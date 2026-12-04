import JSZip from 'jszip';

/**
 * exceljs はグラフを書けないため、生成済み xlsx（zip）に
 * DrawingML のグラフ定義を直接書き足して Excel ネイティブのグラフを埋め込む。
 */

export interface ChartSeries {
  name: string;
  nameRef: string; // 例: "F4"
  valuesRef: string; // 例: "F5:F16"
  values: number[];
  color: string; // "RRGGBB"
  numFormat?: string; // 軸の表示形式
}

interface ChartBase {
  sheetId: number; // exceljs の worksheet.id（= xl/worksheets/sheet{id}.xml）
  sheetName: string;
  title: string;
  categoriesRef: string; // 例: "A5:A16"
  categories: string[];
  // 配置（0 始まりのセル位置）
  anchor: { fromCol: number; fromRow: number; toCol: number; toRow: number };
}

// 棒（左軸）＋ 折れ線（右軸）の複合グラフ
export interface ComboChart extends ChartBase {
  type: 'barLine';
  bar: ChartSeries;
  line: ChartSeries;
}

export interface PieChart extends ChartBase {
  type: 'pie';
  series: ChartSeries;
  sliceColors: string[];
}

export type ChartSpec = ComboChart | PieChart;

const NS_C = 'http://schemas.openxmlformats.org/drawingml/2006/chart';
const NS_A = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const NS_R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const REL_DRAWING = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing';
const REL_CHART = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart';
const CT_DRAWING = 'application/vnd.openxmlformats-officedocument.drawing+xml';
const CT_CHART = 'application/vnd.openxmlformats-officedocument.drawingml.chart+xml';

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// "F5:F16" → 'シート名'!$F$5:$F$16
function absRef(sheetName: string, ref: string): string {
  const abs = ref.replace(/([A-Z]+)(\d+)/g, '$$$1$$$2');
  return `'${esc(sheetName.replace(/'/g, "''"))}'!${abs}`;
}

function strRef(sheetName: string, ref: string, values: string[]): string {
  const pts = values.map((v, i) => `<c:pt idx="${i}"><c:v>${esc(v)}</c:v></c:pt>`).join('');
  return `<c:strRef><c:f>${absRef(sheetName, ref)}</c:f><c:strCache><c:ptCount val="${values.length}"/>${pts}</c:strCache></c:strRef>`;
}

function numRef(sheetName: string, ref: string, values: number[]): string {
  const pts = values.map((v, i) => `<c:pt idx="${i}"><c:v>${v}</c:v></c:pt>`).join('');
  return `<c:numRef><c:f>${absRef(sheetName, ref)}</c:f><c:numCache><c:formatCode>General</c:formatCode><c:ptCount val="${values.length}"/>${pts}</c:numCache></c:numRef>`;
}

const fill = (color: string) => `<a:solidFill><a:srgbClr val="${color}"/></a:solidFill>`;

function title(text: string): string {
  return `<c:title><c:tx><c:rich><a:bodyPr/><a:p><a:pPr><a:defRPr sz="1400" b="1"/></a:pPr><a:r><a:rPr lang="ja-JP" sz="1400" b="1"/><a:t>${esc(text)}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title><c:autoTitleDeleted val="0"/>`;
}

function seriesHead(spec: ChartBase, s: ChartSeries, idx: number): string {
  return `<c:idx val="${idx}"/><c:order val="${idx}"/><c:tx>${strRef(spec.sheetName, s.nameRef, [s.name])}</c:tx>`;
}

function catVal(spec: ChartBase, s: ChartSeries): string {
  return `<c:cat>${strRef(spec.sheetName, spec.categoriesRef, spec.categories)}</c:cat><c:val>${numRef(spec.sheetName, s.valuesRef, s.values)}</c:val>`;
}

function valAx(id: number, crossId: number, pos: 'l' | 'r', numFormat: string, crosses: string, gridlines: boolean): string {
  return `<c:valAx><c:axId val="${id}"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="${pos}"/>${gridlines ? '<c:majorGridlines/>' : ''}<c:numFmt formatCode="${esc(numFormat)}" sourceLinked="0"/><c:majorTickMark val="out"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:crossAx val="${crossId}"/><c:crosses val="${crosses}"/><c:crossBetween val="between"/></c:valAx>`;
}

function catAx(id: number, crossId: number, hidden: boolean): string {
  return `<c:catAx><c:axId val="${id}"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="${hidden ? 1 : 0}"/><c:axPos val="b"/><c:numFmt formatCode="General" sourceLinked="0"/><c:majorTickMark val="out"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:crossAx val="${crossId}"/><c:crosses val="autoZero"/><c:auto val="1"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/></c:catAx>`;
}

function comboChartXml(spec: ComboChart): string {
  const bar = `<c:barChart><c:barDir val="col"/><c:grouping val="clustered"/><c:varyColors val="0"/><c:ser>${seriesHead(spec, spec.bar, 0)}<c:spPr>${fill(spec.bar.color)}</c:spPr><c:invertIfNegative val="0"/>${catVal(spec, spec.bar)}</c:ser><c:gapWidth val="60"/><c:axId val="1001"/><c:axId val="1002"/></c:barChart>`;
  const line = `<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/><c:ser>${seriesHead(spec, spec.line, 1)}<c:spPr><a:ln w="28575" cap="rnd">${fill(spec.line.color)}<a:round/></a:ln></c:spPr><c:marker><c:symbol val="circle"/><c:size val="6"/><c:spPr>${fill(spec.line.color)}<a:ln>${fill(spec.line.color)}</a:ln></c:spPr></c:marker>${catVal(spec, spec.line)}<c:smooth val="0"/></c:ser><c:marker val="1"/><c:axId val="1003"/><c:axId val="1004"/></c:lineChart>`;
  const axes =
    catAx(1001, 1002, false) +
    valAx(1002, 1001, 'l', spec.bar.numFormat ?? 'General', 'autoZero', true) +
    catAx(1003, 1004, true) +
    valAx(1004, 1003, 'r', spec.line.numFormat ?? 'General', 'max', false);
  return chartSpace(`${title(spec.title)}<c:plotArea><c:layout/>${bar}${line}${axes}</c:plotArea><c:legend><c:legendPos val="b"/><c:overlay val="0"/></c:legend><c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/>`);
}

function pieChartXml(spec: PieChart): string {
  const dPts = spec.categories
    .map((_, i) => `<c:dPt><c:idx val="${i}"/><c:bubble3D val="0"/><c:spPr>${fill(spec.sliceColors[i % spec.sliceColors.length])}<a:ln w="12700"><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></a:ln></c:spPr></c:dPt>`)
    .join('');
  const dLbls = `<c:dLbls><c:numFmt formatCode="0.0%" sourceLinked="0"/><c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr><c:dLblPos val="bestFit"/><c:showLegendKey val="0"/><c:showVal val="0"/><c:showCatName val="1"/><c:showSerName val="0"/><c:showPercent val="1"/><c:showBubbleSize val="0"/><c:showLeaderLines val="1"/></c:dLbls>`;
  const pie = `<c:pieChart><c:varyColors val="1"/><c:ser>${seriesHead(spec, spec.series, 0)}${dPts}${dLbls}${catVal(spec, spec.series)}</c:ser><c:firstSliceAng val="0"/></c:pieChart>`;
  return chartSpace(`${title(spec.title)}<c:plotArea><c:layout/>${pie}</c:plotArea><c:legend><c:legendPos val="r"/><c:overlay val="0"/></c:legend><c:plotVisOnly val="1"/>`);
}

function chartSpace(chartBody: string): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<c:chartSpace xmlns:c="${NS_C}" xmlns:a="${NS_A}" xmlns:r="${NS_R}"><c:roundedCorners val="0"/><c:chart>${chartBody}</c:chart><c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="1000"/></a:pPr><a:endParaRPr lang="ja-JP"/></a:p></c:txPr></c:chartSpace>`;
}

function drawingXml(specs: { spec: ChartSpec; relId: string }[]): string {
  const anchors = specs
    .map(({ spec, relId }, i) => {
      const { fromCol, fromRow, toCol, toRow } = spec.anchor;
      return `<xdr:twoCellAnchor editAs="oneCell"><xdr:from><xdr:col>${fromCol}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${fromRow}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:to><xdr:col>${toCol}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${toRow}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to><xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${i + 2}" name="${esc(spec.title)}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="${NS_C}"><c:chart xmlns:c="${NS_C}" xmlns:r="${NS_R}" r:id="${relId}"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor>`;
    })
    .join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="${NS_A}">${anchors}</xdr:wsDr>`;
}

function relsXml(rels: { id: string; type: string; target: string }[]): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels
    .map((r) => `<Relationship Id="${r.id}" Type="${r.type}" Target="${r.target}"/>`)
    .join('')}</Relationships>`;
}

// 既存の rels に Relationship を1つ追加し、付与した Id を返す
function appendRel(xml: string, type: string, target: string): { xml: string; id: string } {
  let n = 1;
  while (xml.includes(`Id="rId${n}"`)) n++;
  const id = `rId${n}`;
  return { xml: xml.replace('</Relationships>', `<Relationship Id="${id}" Type="${type}" Target="${target}"/></Relationships>`), id };
}

// <drawing> は CT_Worksheet のスキーマ順で legacyDrawing / tableParts / extLst などより前に置く
function insertDrawingElement(sheetXml: string, relId: string): string {
  let xml = sheetXml;
  if (!/<worksheet[^>]*xmlns:r=/.test(xml)) {
    xml = xml.replace('<worksheet', `<worksheet xmlns:r="${NS_R}"`);
  }
  const el = `<drawing r:id="${relId}"/>`;
  const following = ['<legacyDrawing', '<legacyDrawingHF', '<picture', '<oleObjects', '<controls', '<webPublishItems', '<tableParts', '<extLst', '</worksheet>'];
  const positions = following.map((tag) => xml.indexOf(tag)).filter((i) => i >= 0);
  const at = Math.min(...positions);
  return xml.slice(0, at) + el + xml.slice(at);
}

/**
 * xlsx バッファにグラフを追加して返す
 */
export async function addCharts(xlsx: Buffer, charts: ChartSpec[]): Promise<Buffer> {
  if (charts.length === 0) return xlsx;
  const zip = await JSZip.loadAsync(xlsx);

  const nextIndex = (dir: string, prefix: string) => {
    let n = 1;
    while (zip.file(`${dir}/${prefix}${n}.xml`)) n++;
    return n;
  };

  let contentTypes = await zip.file('[Content_Types].xml')!.async('string');

  // シートごとに 1 つの drawing にまとめる
  const bySheet = new Map<number, ChartSpec[]>();
  for (const c of charts) bySheet.set(c.sheetId, [...(bySheet.get(c.sheetId) ?? []), c]);

  for (const [sheetId, specs] of bySheet) {
    const sheetPath = `xl/worksheets/sheet${sheetId}.xml`;
    const sheetFile = zip.file(sheetPath);
    if (!sheetFile) throw new Error(`Worksheet not found: ${sheetPath}`);

    // グラフ本体
    const chartRels: { spec: ChartSpec; relId: string }[] = [];
    const drawingRels: { id: string; type: string; target: string }[] = [];
    for (const [i, spec] of specs.entries()) {
      const n = nextIndex('xl/charts', 'chart');
      zip.file(`xl/charts/chart${n}.xml`, spec.type === 'pie' ? pieChartXml(spec) : comboChartXml(spec));
      contentTypes = contentTypes.replace('</Types>', `<Override PartName="/xl/charts/chart${n}.xml" ContentType="${CT_CHART}"/></Types>`);
      const relId = `rId${i + 1}`;
      drawingRels.push({ id: relId, type: REL_CHART, target: `../charts/chart${n}.xml` });
      chartRels.push({ spec, relId });
    }

    // drawing
    const d = nextIndex('xl/drawings', 'drawing');
    zip.file(`xl/drawings/drawing${d}.xml`, drawingXml(chartRels));
    zip.file(`xl/drawings/_rels/drawing${d}.xml.rels`, relsXml(drawingRels));
    contentTypes = contentTypes.replace('</Types>', `<Override PartName="/xl/drawings/drawing${d}.xml" ContentType="${CT_DRAWING}"/></Types>`);

    // シート → drawing の関連付け
    const sheetRelsPath = `xl/worksheets/_rels/sheet${sheetId}.xml.rels`;
    const existingRels = (await zip.file(sheetRelsPath)?.async('string')) ?? relsXml([]);
    const { xml: sheetRels, id } = appendRel(existingRels, REL_DRAWING, `../drawings/drawing${d}.xml`);
    zip.file(sheetRelsPath, sheetRels);
    zip.file(sheetPath, insertDrawingElement(await sheetFile.async('string'), id));
  }

  zip.file('[Content_Types].xml', contentTypes);
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}
