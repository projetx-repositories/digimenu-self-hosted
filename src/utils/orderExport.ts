
import { Order } from '@/types/order';
import { logger } from './logger';
import { jsPDF } from 'jspdf';
import { autoTable } from 'jspdf-autotable';

export interface ExportOptions {
  format: 'csv' | 'json' | 'pdf';
  dateRange?: {
    from: Date;
    to: Date;
  };
  includeItems?: boolean;
}

export function exportOrders(orders: Order[], options: ExportOptions = { format: 'csv' }): void {
  try {
    logger.info('Starting order export', { 
      orderCount: orders.length, 
      format: options.format 
    });

    let filteredOrders = orders;

    // Filtrer par date si spécifié
    if (options.dateRange) {
      filteredOrders = orders.filter(order => {
        const orderDate = new Date(order.createdAt);
        return orderDate >= options.dateRange!.from && orderDate <= options.dateRange!.to;
      });
    }

    if (options.format === 'csv') {
      exportToCSV(filteredOrders, options.includeItems);
    } else if (options.format === 'json') {
      exportToJSON(filteredOrders);
    } else if (options.format === 'pdf') {
      exportToPDF(filteredOrders);
    }

    logger.info('Order export completed successfully', { 
      exportedCount: filteredOrders.length 
    });
  } catch (error) {
    logger.error('Failed to export orders', { error });
    throw new Error('Échec de l\'export des commandes');
  }
}

function exportToCSV(orders: Order[], includeItems: boolean = false): void {
  const headers = [
    'ID',
    'Date',
    'Client',
    'Téléphone',
    'Mode de livraison',
    'Statut',
    'Total (FCFA)',
    'Adresse',
    'Table',
    'Notes'
  ];

  if (includeItems) {
    headers.push('Articles', 'Quantités');
  }

  const csvContent = [
    headers.join(','),
    ...orders.map(order => {
      const row = [
        `"${order.id}"`,
        `"${new Date(order.createdAt).toLocaleDateString('fr-FR')}"`,
        `"${order.customerName}"`,
        `"${order.customerPhone}"`,
        `"${getDeliveryMethodLabel(order.delivery_method)}"`,
        `"${getStatusLabel(order.status)}"`,
        order.total.toString(),
        `"${order.address || ''}"`,
        `"${order.table_number || ''}"`,
        `"${order.notes || ''}"`
      ];

      if (includeItems) {
        const items = order.items.map(item => `${item.name} (${item.quantity})`).join('; ');
        const quantities = order.items.map(item => item.quantity).join('; ');
        row.push(`"${items}"`, `"${quantities}"`);
      }

      return row.join(',');
    })
  ].join('\n');

  downloadFile(csvContent, 'commandes_export.csv', 'text/csv');
}

function exportToJSON(orders: Order[]): void {
  const jsonContent = JSON.stringify(orders, null, 2);
  downloadFile(jsonContent, 'commandes_export.json', 'application/json');
}

function downloadFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  
  URL.revokeObjectURL(url);
}

function getDeliveryMethodLabel(method?: string): string {
  switch (method) {
    case 'pickup': return 'À emporter';
    case 'delivery': return 'Livraison';
    case 'dine_in': return 'Sur place';
    default: return 'Non spécifié';
  }
}

function getStatusLabel(status: string): string {
  switch (status) {
    case 'pending': return 'En attente';
    case 'preparing': return 'En préparation';
    case 'ready': return 'Prêt';
    case 'completed': return 'Terminé';
    case 'cancelled': return 'Annulé';
    default: return status;
  }
}

function formatNumber(num: number): string {
  // Formater le nombre avec un espace comme séparateur de milliers
  return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

function exportToPDF(orders: Order[]): void {
  const doc = new jsPDF('landscape'); // Mode paysage pour plus de largeur
  
  // Calculer les totaux par statut (nombre et montant)
  const statusStats = orders.reduce((acc, order) => {
    if (!acc[order.status]) {
      acc[order.status] = { count: 0, amount: 0 };
    }
    acc[order.status].count += 1;
    acc[order.status].amount += order.total;
    return acc;
  }, {} as Record<string, { count: number; amount: number }>);
  
  const totalAmount = orders.reduce((sum, order) => sum + order.total, 0);
  
  // En-tête
  doc.setFontSize(18);
  doc.text('DigiMenu - Export des commandes', 14, 20);
  
  doc.setFontSize(11);
  doc.text(`Date d'export: ${new Date().toLocaleDateString('fr-FR')}`, 14, 28);
  
  // Statistiques globales
  let yPos = 35;
  doc.setFontSize(10);
  doc.setFont(undefined, 'bold');
  doc.text(`Nombre total de commandes: ${orders.length}`, 14, yPos);
  yPos += 6;
  doc.text(`Montant total: ${formatNumber(totalAmount)} FCFA`, 14, yPos);
  yPos += 8;
  
  // Détails par statut
  doc.setFont(undefined, 'normal');
  doc.setTextColor(80);
  
  const statusOrder: Array<{ key: string; label: string }> = [
    { key: 'pending', label: 'En attente' },
    { key: 'preparing', label: 'En préparation' },
    { key: 'ready', label: 'Prêt' },
    { key: 'completed', label: 'Terminé' },
    { key: 'cancelled', label: 'Annulé' }
  ];
  
  statusOrder.forEach(status => {
    const stats = statusStats[status.key];
    if (stats && stats.count > 0) {
      doc.text(
        `Montant total ${status.label.toLowerCase()} (${stats.count}): ${formatNumber(stats.amount)} FCFA`,
        14,
        yPos
      );
      yPos += 5;
    }
  });
  
  yPos += 3;
  doc.setTextColor(0); // Réinitialiser la couleur
  doc.setFont(undefined, 'normal');
  
  // Préparer les données du tableau avec les articles
  const headers = [
    'ID',
    'Date',
    'Client',
    'Téléphone',
    'Mode',
    'Articles commandés',
    'Statut',
    'Total (FCFA)'
  ];
  
  const data = orders.map(order => {
    // Formater les articles sous forme de liste
    const articles = order.items
      .map(item => `${item.quantity}x ${item.name}`)
      .join('\n');
    
    return [
      order.id.slice(0, 8),
      new Date(order.createdAt).toLocaleDateString('fr-FR'),
      order.customerName,
      order.customerPhone,
      getDeliveryMethodLabel(order.delivery_method),
      articles,
      getStatusLabel(order.status),
      formatNumber(order.total)
    ];
  });
  
  // Créer le tableau
  autoTable(doc, {
    head: [headers],
    body: data,
    startY: yPos + 3,
    styles: {
      fontSize: 8,
      cellPadding: 3,
      overflow: 'linebreak',
      cellWidth: 'wrap'
    },
    headStyles: {
      fillColor: [212, 146, 51], // Couleur sapidite-or
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      halign: 'center'
    },
    columnStyles: {
      0: { cellWidth: 20 }, // ID
      1: { cellWidth: 25 }, // Date
      2: { cellWidth: 35 }, // Client
      3: { cellWidth: 30 }, // Téléphone
      4: { cellWidth: 25 }, // Mode
      5: { cellWidth: 70 }, // Articles (plus large)
      6: { cellWidth: 25 }, // Statut
      7: { cellWidth: 30, halign: 'right' } // Total
    },
    alternateRowStyles: {
      fillColor: [245, 245, 245]
    },
    margin: { left: 14, right: 14 }
  });
  
  // Pied de page sur toutes les pages
  const pageCount = doc.internal.pages.length - 1;
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(9);
    doc.setTextColor(150);
    doc.text(
      `Page ${i} sur ${pageCount}`,
      doc.internal.pageSize.width / 2,
      doc.internal.pageSize.height - 10,
      { align: 'center' }
    );
  }
  
  // Télécharger le PDF
  const filename = `commandes_export_${new Date().toISOString().split('T')[0]}.pdf`;
  doc.save(filename);
}
