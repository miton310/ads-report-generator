import ExcelJS from 'exceljs';
import { MonthlyReport } from '@/types';

/**
 * Generate Excel file from monthly report
 */
export async function generateExcelReport(report: MonthlyReport): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Monthly Report');

  // Header information
  worksheet.addRow(['Google Ads Monthly Report']);
  worksheet.addRow([`Period: ${report.year}/${report.month}`]);
  worksheet.addRow([`Customer ID: ${report.customerId}`]);
  if (report.customerName) {
    worksheet.addRow([`Customer Name: ${report.customerName}`]);
  }
  worksheet.addRow([`Generated: ${new Date(report.generatedAt).toLocaleString('ja-JP')}`]);
  worksheet.addRow([]); // Empty row

  // Summary table
  worksheet.addRow(['[Overall Summary]']);
  const summaryHeaders = [
    'Impressions',
    'Clicks',
    'Cost',
    'Conversions',
    'Conversion Value',
    'CTR (%)',
    'CPC',
    'CPA',
    'ROAS',
  ];
  worksheet.addRow(summaryHeaders);

  const summaryRow = [
    report.summary.impressions,
    report.summary.clicks,
    Math.round(report.summary.cost),
    report.summary.conversions.toFixed(2),
    Math.round(report.summary.conversionValue),
    report.summary.ctr.toFixed(2),
    Math.round(report.summary.cpc),
    Math.round(report.summary.cpa),
    report.summary.roas.toFixed(2),
  ];
  worksheet.addRow(summaryRow);
  worksheet.addRow([]); // Empty row

  // Campaign table
  worksheet.addRow(['[Campaign Details]']);
  const campaignHeaders = [
    'Campaign ID',
    'Campaign Name',
    'Impressions',
    'Clicks',
    'Cost',
    'Conversions',
    'Conversion Value',
    'CTR (%)',
    'CPC',
    'CPA',
    'ROAS',
  ];

  const headerRow = worksheet.addRow(campaignHeaders);

  // Header row styling
  headerRow.font = { bold: true };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFD3D3D3' },
  };

  // Add campaign data
  for (const campaign of report.campaigns) {
    worksheet.addRow([
      campaign.campaignId,
      campaign.campaignName,
      campaign.impressions,
      campaign.clicks,
      Math.round(campaign.cost),
      campaign.conversions.toFixed(2),
      Math.round(campaign.conversionValue),
      campaign.ctr.toFixed(2),
      Math.round(campaign.cpc),
      Math.round(campaign.cpa),
      campaign.roas.toFixed(2),
    ]);
  }

  // Auto-adjust column widths
  worksheet.columns.forEach((column) => {
    if (column && column.eachCell) {
      let maxLength = 0;
      column.eachCell({ includeEmpty: false }, (cell) => {
        const cellValue = cell.value?.toString() || '';
        maxLength = Math.max(maxLength, cellValue.length);
      });
      column.width = Math.min(maxLength + 2, 30);
    }
  });

  // Generate Excel file as buffer
  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

/**
 * Generate single Excel file from multiple reports (multiple sheets)
 */
export async function generateMultipleExcelReports(reports: MonthlyReport[]): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();

  for (const report of reports) {
    const sheetName = `${report.customerName || report.customerId}`;
    const worksheet = workbook.addWorksheet(sheetName.slice(0, 31)); // Sheet name max 31 chars

    // Add report to each sheet in the same format
    // Header information
    worksheet.addRow(['Google Ads Monthly Report']);
    worksheet.addRow([`Period: ${report.year}/${report.month}`]);
    worksheet.addRow([`Customer ID: ${report.customerId}`]);
    if (report.customerName) {
      worksheet.addRow([`Customer Name: ${report.customerName}`]);
    }
    worksheet.addRow([]); // Empty row

    // Summary table
    worksheet.addRow(['[Overall Summary]']);
    const summaryHeaders = [
      'Impressions',
      'Clicks',
      'Cost',
      'Conversions',
      'Conversion Value',
      'CTR (%)',
      'CPC',
      'CPA',
      'ROAS',
    ];
    worksheet.addRow(summaryHeaders);

    const summaryRow = [
      report.summary.impressions,
      report.summary.clicks,
      Math.round(report.summary.cost),
      report.summary.conversions.toFixed(2),
      Math.round(report.summary.conversionValue),
      report.summary.ctr.toFixed(2),
      Math.round(report.summary.cpc),
      Math.round(report.summary.cpa),
      report.summary.roas.toFixed(2),
    ];
    worksheet.addRow(summaryRow);
    worksheet.addRow([]); // Empty row

    // Campaign table
    worksheet.addRow(['[Campaign Details]']);
    const campaignHeaders = [
      'Campaign ID',
      'Campaign Name',
      'Impressions',
      'Clicks',
      'Cost',
      'Conversions',
      'Conversion Value',
      'CTR (%)',
      'CPC',
      'CPA',
      'ROAS',
    ];

    const headerRow = worksheet.addRow(campaignHeaders);

    // Header row styling
    headerRow.font = { bold: true };
    headerRow.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFD3D3D3' },
    };

    // Add campaign data
    for (const campaign of report.campaigns) {
      worksheet.addRow([
        campaign.campaignId,
        campaign.campaignName,
        campaign.impressions,
        campaign.clicks,
        Math.round(campaign.cost),
        campaign.conversions.toFixed(2),
        Math.round(campaign.conversionValue),
        campaign.ctr.toFixed(2),
        Math.round(campaign.cpc),
        Math.round(campaign.cpa),
        campaign.roas.toFixed(2),
      ]);
    }

    // Auto-adjust column widths
    worksheet.columns.forEach((column) => {
      if (column && column.eachCell) {
        let maxLength = 0;
        column.eachCell({ includeEmpty: false }, (cell) => {
          const cellValue = cell.value?.toString() || '';
          maxLength = Math.max(maxLength, cellValue.length);
        });
        column.width = Math.min(maxLength + 2, 30);
      }
    });
  }

  // Generate Excel file as buffer
  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}
