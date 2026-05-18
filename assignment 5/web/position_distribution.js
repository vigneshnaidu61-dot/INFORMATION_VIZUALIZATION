// Position color mapping
const positionColors = {
    'GK': '#FF6B6B',      // Red for keepers
    'DF': '#4ECDC4',      // Teal for defenders
    'MF': '#45B7D1',      // Blue for midfielders
    'FW': '#FFA07A'       // Salmon for forwards
};

const positionLabels = {
    'GK': 'Goalkeepers',
    'DF': 'Defenders',
    'MF': 'Midfielders',
    'FW': 'Forwards'
};

let allData = [];
let chartData = [];

// Load data and initialize
async function loadData() {
    try {
        const response = await fetch('pca_points.json');
        allData = await response.json();
        
        console.log('Data loaded:', allData.length, 'players');
        
        // Process data by season and position
        processChartData();
        drawChart();
        displayLegend();
    } catch (error) {
        console.error('Error loading data:', error);
    }
}

// Process data to get counts by season and position
function processChartData() {
    const seasons = ['2023-24', '2024-25', '2025-26'];
    const positions = ['GK', 'DF', 'MF', 'FW'];
    
    chartData = [];
    
    seasons.forEach(season => {
        const seasonPlayers = allData.filter(d => d.season === season);
        
        positions.forEach(pos => {
            const count = seasonPlayers.filter(d => d.position === pos).length;
            chartData.push({
                season: season,
                position: pos,
                count: count
            });
        });
    });
}

// Draw grouped bar chart
function drawChart() {
    const margin = { top: 30, right: 30, bottom: 40, left: 60 };
    const width = 900 - margin.left - margin.right;
    const height = 500 - margin.top - margin.bottom;
    
    const svg = d3.select('#chart-svg');
    svg.selectAll('*').remove();
    
    const g = svg.append('g')
        .attr('transform', `translate(${margin.left},${margin.top})`);
    
    // Get unique seasons and positions
    const seasons = [...new Set(chartData.map(d => d.season))];
    const positions = ['GK', 'DF', 'MF', 'FW'];
    
    // Scales
    const xScale = d3.scaleBand()
        .domain(seasons)
        .range([0, width])
        .padding(0.3);
    
    const maxCount = d3.max(chartData, d => d.count);
    const yScale = d3.scaleLinear()
        .domain([0, maxCount * 1.1])
        .range([height, 0]);
    
    const colorScale = d3.scaleOrdinal()
        .domain(positions)
        .range(positions.map(p => positionColors[p]));
    
    // Subgrouping scale
    const xSubScale = d3.scaleBand()
        .domain(positions)
        .range([0, xScale.bandwidth()])
        .padding(0.2);
    
    // Draw grid lines
    g.append('g')
        .attr('class', 'grid')
        .call(d3.axisLeft(yScale)
            .tickSize(-width)
            .tickFormat('')
        )
        .style('stroke', '#00ffcc')
        .style('stroke-opacity', 0.1)
        .style('stroke-width', 1);
    
    // Draw Y axis
    g.append('g')
        .attr('class', 'y-axis')
        .call(d3.axisLeft(yScale).tickSize(0))
        .style('color', '#666')
        .style('font-size', '12px');
    
    g.selectAll('.y-axis .domain').style('stroke', '#00ffcc').style('stroke-opacity', 0.3);
    
    // Draw X axis
    g.append('g')
        .attr('transform', `translate(0,${height})`)
        .attr('class', 'x-axis')
        .call(d3.axisBottom(xScale).tickSize(0))
        .style('color', '#666')
        .style('font-size', '12px')
        .style('font-weight', '600');
    
    g.selectAll('.x-axis .domain').style('stroke', '#00ffcc').style('stroke-opacity', 0.3);
    
    // Draw Y axis label
    g.append('text')
        .attr('transform', 'rotate(-90)')
        .attr('y', 0 - margin.left)
        .attr('x', 0 - (height / 2))
        .attr('dy', '1em')
        .style('text-anchor', 'middle')
        .style('fill', '#00ff88')
        .style('font-size', '12px')
        .style('font-weight', '600')
        .text('Number of Players');
    
    // Draw groups of bars
    g.selectAll('.season-group')
        .data(seasons)
        .enter()
        .append('g')
        .attr('class', 'season-group')
        .attr('transform', d => `translate(${xScale(d)},0)`)
        .selectAll('rect')
        .data(season => positions.map(pos => ({
            season: season,
            position: pos,
            count: chartData.find(d => d.season === season && d.position === pos).count
        })))
        .enter()
        .append('rect')
        .attr('class', 'bar')
        .attr('x', d => xSubScale(d.position))
        .attr('y', d => yScale(d.count))
        .attr('width', xSubScale.bandwidth())
        .attr('height', d => height - yScale(d.count))
        .style('fill', d => positionColors[d.position])
        .style('opacity', 0.85)
        .on('mouseover', function(event, d) {
            d3.select(this).style('opacity', 1);
            showTooltip(event, d);
        })
        .on('mouseout', function() {
            d3.select(this).style('opacity', 0.85);
            hideTooltip();
        });
    
    // Add value labels on bars
    g.selectAll('.season-group')
        .selectAll('text')
        .data(season => positions.map(pos => ({
            season: season,
            position: pos,
            count: chartData.find(d => d.season === season && d.position === pos).count
        })))
        .enter()
        .append('text')
        .attr('x', d => xSubScale(d.position) + xSubScale.bandwidth() / 2)
        .attr('y', d => yScale(d.count) - 5)
        .attr('text-anchor', 'middle')
        .style('font-size', '11px')
        .style('fill', '#e0e0e0')
        .style('font-weight', '600')
        .text(d => d.count);
}

// Display legend
function displayLegend() {
    const legend = d3.select('#legend');
    legend.selectAll('*').remove();
    
    const positions = ['GK', 'DF', 'MF', 'FW'];
    
    legend.selectAll('.legend-item')
        .data(positions)
        .enter()
        .append('div')
        .attr('class', 'legend-item')
        .html(pos => `
            <div class="legend-color" style="background-color: ${positionColors[pos]};"></div>
            <span>${positionLabels[pos]}</span>
        `);
}

// Show tooltip
function showTooltip(event, d) {
    const tooltip = document.getElementById('tooltip');
    tooltip.style.display = 'block';
    tooltip.style.left = (event.pageX + 10) + 'px';
    tooltip.style.top = (event.pageY - 10) + 'px';
    tooltip.innerHTML = `
        <strong>${d.season}</strong><br>
        ${positionLabels[d.position]}<br>
        <strong>${d.count} players</strong>
    `;
}

// Hide tooltip
function hideTooltip() {
    document.getElementById('tooltip').style.display = 'none';
}

// Initialize
document.addEventListener('DOMContentLoaded', loadData);
