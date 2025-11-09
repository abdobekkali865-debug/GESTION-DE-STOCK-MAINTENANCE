// Rapports et Statistiques - Gestion Stock Maintenance
class ReportsManager {
    constructor() {
        this.stockManager = new StockManager();
        this.init();
    }

    init() {
        this.generateCharts();
        this.updateStatistics();
        this.renderMovementHistory();
    }

    generateCharts() {
        this.generateCategoryChart();
        this.generateStockLevelsChart();
        this.generateMovementHistoryChart();
    }

    generateCategoryChart() {
        const categories = {};
        const categoryLabels = {
            'mecanique': 'Mécanique',
            'electrique': 'Électrique',
            'hydraulique': 'Hydraulique',
            'pneumatique': 'Pneumatique',
            'outillage': 'Outillage',
            'consommable': 'Consommable'
        };

        this.stockManager.items.forEach(item => {
            const category = categoryLabels[item.category] || item.category;
            categories[category] = (categories[category] || 0) + item.stock;
        });

        const data = [{
            values: Object.values(categories),
            labels: Object.keys(categories),
            type: 'pie',
            hole: 0.4,
            marker: {
                colors: ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#06B6D4']
            },
            textinfo: 'label+percent',
            textposition: 'outside'
        }];

        const layout = {
            showlegend: false,
            margin: { t: 0, b: 0, l: 0, r: 0 },
            font: { size: 12 }
        };

        Plotly.newPlot('category-chart', data, layout, {responsive: true});
    }

    generateStockLevelsChart() {
        const items = this.stockManager.items.slice(0, 10); // Top 10 items
        
        const trace1 = {
            x: items.map(item => item.reference),
            y: items.map(item => item.stock),
            name: 'Stock Actuel',
            type: 'bar',
            marker: { color: '#3B82F6' }
        };

        const trace2 = {
            x: items.map(item => item.reference),
            y: items.map(item => item.minStock),
            name: 'Stock Minimum',
            type: 'bar',
            marker: { color: '#EF4444' }
        };

        const data = [trace1, trace2];

        const layout = {
            barmode: 'group',
            xaxis: { title: 'Articles' },
            yaxis: { title: 'Quantité' },
            margin: { t: 20, b: 60, l: 60, r: 20 },
            font: { size: 12 }
        };

        Plotly.newPlot('stock-levels-chart', data, layout, {responsive: true});
    }

    generateMovementHistoryChart() {
        // Générer les 30 derniers jours
        const days = [];
        const entries = [];
        const exits = [];
        
        for (let i = 29; i >= 0; i--) {
            const date = new Date();
            date.setDate(date.getDate() - i);
            days.push(date.toLocaleDateString('fr-FR', { month: 'short', day: 'numeric' }));
            
            const dayEntries = this.stockManager.movements
                .filter(m => {
                    const mDate = new Date(m.date);
                    return m.type === 'entry' && 
                           mDate.toDateString() === date.toDateString();
                })
                .reduce((sum, m) => sum + m.quantity, 0);
            
            const dayExits = this.stockManager.movements
                .filter(m => {
                    const mDate = new Date(m.date);
                    return m.type === 'exit' && 
                           mDate.toDateString() === date.toDateString();
                })
                .reduce((sum, m) => sum + m.quantity, 0);
            
            entries.push(dayEntries);
            exits.push(dayExits);
        }

        const trace1 = {
            x: days,
            y: entries,
            name: 'Entrées',
            type: 'scatter',
            mode: 'lines+markers',
            line: { color: '#10B981', width: 3 },
            marker: { size: 6 }
        };

        const trace2 = {
            x: days,
            y: exits,
            name: 'Sorties',
            type: 'scatter',
            mode: 'lines+markers',
            line: { color: '#EF4444', width: 3 },
            marker: { size: 6 }
        };

        const data = [trace1, trace2];

        const layout = {
            xaxis: { title: 'Date' },
            yaxis: { title: 'Quantité' },
            margin: { t: 20, b: 60, l: 60, r: 20 },
            font: { size: 12 },
            legend: { x: 0, y: 1 }
        };

        Plotly.newPlot('movement-history-chart', data, layout, {responsive: true});
    }

    updateStatistics() {
        // Calculer la valeur totale du stock (estimation)
        const totalValue = this.stockManager.items.reduce((sum, item) => {
            // Estimation basée sur la catégorie
            const basePrices = {
                'mecanique': 45,
                'electrique': 120,
                'hydraulique': 85,
                'pneumatique': 65,
                'outillage': 95,
                'consommable': 25
            };
            const price = basePrices[item.category] || 50;
            return sum + (item.stock * price);
        }, 0);

        // Taux de rotation (sorties / stock moyen)
        const currentMonth = new Date().getMonth();
        const currentYear = new Date().getFullYear();
        
        const monthlyExits = this.stockManager.movements
            .filter(m => {
                const date = new Date(m.date);
                return m.type === 'exit' && date.getMonth() === currentMonth && date.getFullYear() === currentYear;
            })
            .reduce((sum, m) => sum + m.quantity, 0);

        const totalStock = this.stockManager.items.reduce((sum, item) => sum + item.stock, 0);
        const rotationRate = totalStock > 0 ? ((monthlyExits / totalStock) * 100).toFixed(1) : 0;

        // Articles en rupture de stock
        const outOfStock = this.stockManager.items.filter(item => item.stock === 0).length;

        // Moyenne de jours de stock (simplifiée)
        const avgStockDays = Math.round(totalStock / Math.max(monthlyExits, 1));

        // Mettre à jour l'affichage
        document.getElementById('total-value').textContent = `€${totalValue.toLocaleString()}`;
        document.getElementById('rotation-rate').textContent = `${rotationRate}%`;
        document.getElementById('out-of-stock').textContent = outOfStock;
        document.getElementById('avg-stock-days').textContent = `${avgStockDays} jours`;
    }

    renderMovementHistory() {
        const tbody = document.getElementById('movement-history-table');
        tbody.innerHTML = '';

        // Trier les mouvements par date (les plus récents en premier)
        const sortedMovements = [...this.stockManager.movements]
            .sort((a, b) => new Date(b.date) - new Date(a.date))
            .slice(0, 20); // 20 derniers mouvements

        sortedMovements.forEach(movement => {
            const item = this.stockManager.items.find(i => i.id === movement.itemId);
            if (!item) return;

            const row = document.createElement('tr');
            const typeClass = movement.type === 'entry' ? 'text-green-600' : 'text-red-600';
            const typeIcon = movement.type === 'entry' ? 'fa-arrow-down' : 'fa-arrow-up';
            const typeLabel = movement.type === 'entry' ? 'Entrée' : 'Sortie';

            row.innerHTML = `
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    ${new Date(movement.date).toLocaleDateString('fr-FR')}
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    ${item.designation}
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-sm">
                    <span class="${typeClass}">
                        <i class="fas ${typeIcon} mr-1"></i>
                        ${typeLabel}
                    </span>
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    ${movement.quantity}
                </td>
                <td class="px-6 py-4 text-sm text-gray-500">
                    ${movement.reason || '-'}
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    ${movement.oldStock + (movement.type === 'entry' ? movement.quantity : -movement.quantity)}
                </td>
            `;
            tbody.appendChild(row);
        });
    }

    generateMonthlyReport() {
        // Générer un rapport PDF (simulation)
        const reportData = {
            month: new Date().toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }),
            totalItems: this.stockManager.items.length,
            totalValue: document.getElementById('total-value').textContent,
            rotationRate: document.getElementById('rotation-rate').textContent,
            outOfStock: document.getElementById('out-of-stock').textContent,
            lowStockItems: this.stockManager.items.filter(item => item.stock <= item.minStock).length
        };

        // Créer un contenu HTML pour le rapport
        const reportContent = `
            <h1>Rapport Mensuel - Gestion Stock Maintenance</h1>
            <h2>Mois: ${reportData.month}</h2>
            
            <h3>Statistiques Générales</h3>
            <ul>
                <li>Nombre total d'articles: ${reportData.totalItems}</li>
                <li>Valeur totale du stock: ${reportData.totalValue}</li>
                <li>Taux de rotation: ${reportData.rotationRate}</li>
                <li>Articles en rupture: ${reportData.outOfStock}</li>
                <li>Articles en stock faible: ${reportData.lowStockItems}</li>
            </ul>
            
            <h3>Recommandations</h3>
            <ul>
                <li>Surveiller les articles en stock faible</li>
                <li>Planifier les réapprovisionnements nécessaires</li>
                <li>Optimiser les niveaux de stock minimum</li>
            </ul>
        `;

        // Ouvrir une nouvelle fenêtre avec le rapport
        const newWindow = window.open('', '_blank');
        newWindow.document.write(`
            <html>
                <head>
                    <title>Rapport Mensuel - ${reportData.month}</title>
                    <style>
                        body { font-family: Arial, sans-serif; margin: 40px; }
                        h1 { color: #1f2937; }
                        h2 { color: #374151; }
                        h3 { color: #4b5563; }
                        ul { line-height: 1.6; }
                    </style>
                </head>
                <body>${reportContent}</body>
            </html>
        `);
        newWindow.document.close();
        newWindow.print();
    }

    exportAllData() {
        // Exporter toutes les données
        const data = {
            items: this.stockManager.items,
            movements: this.stockManager.movements,
            exportDate: new Date().toISOString()
        };

        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', `stock_data_${new Date().toISOString().split('T')[0]}.json`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }
}

// Initialiser le gestionnaire de rapports
let reportsManager;
document.addEventListener('DOMContentLoaded', function() {
    reportsManager = new ReportsManager();
});