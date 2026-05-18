// Global state
let globalData = [];
let filteredData = [];
let globalScales = {
    xDomain: [0, 1],
    yDomain: [0, 1]
};
let currentState = {
    colorMode: 'position',
    filters: {
        season: '',
        position: '',
        search: ''
    }
};

// Color palettes
const colorPalettes = {
    position: {
        'GK': '#49d7ff',
        'DF': '#7c5cff',
        'MF': '#37d67a',
        'FW': '#ffb020',
        'Unknown': '#9aa6bd'
    }
};

// Load data on page load
document.addEventListener('DOMContentLoaded', async () => {
    try {
        const response = await fetch(`../data/processed/pca_points.json?t=${Date.now()}`);
        globalData = await response.json();
        
        console.log(`Loaded ${globalData.length} players`);
        console.log(`Seasons available: ${Array.from(new Set(globalData.map(p => p.season))).sort().join(', ')}`);
        
        // Calculate and store global PCA scales
        calculateGlobalScales();
        
        // Populate season dropdown
        populateSeasonDropdown();
        
        // Initialize filters and chart
        setupFilters();
        applyFilters();
        initializePCAChart();
        updateStats();
    } catch (error) {
        console.error('Error loading data:', error);
        document.querySelector('.main-content').innerHTML = 
            '<div style="color: #ff4444; padding: 20px;">Error loading data. Check console.</div>';
    }
});

// Calculate global PCA scales from all data
function calculateGlobalScales() {
    const xExtent = d3.extent(globalData, d => d.pc1);
    const yExtent = d3.extent(globalData, d => d.pc2);
    
    globalScales.xDomain = [xExtent[0] - 0.5, xExtent[1] + 0.5];
    globalScales.yDomain = [yExtent[0] - 0.5, yExtent[1] + 0.5];
    
    console.log(`Global scales - PC1: [${globalScales.xDomain[0].toFixed(2)}, ${globalScales.xDomain[1].toFixed(2)}], PC2: [${globalScales.yDomain[0].toFixed(2)}, ${globalScales.yDomain[1].toFixed(2)}]`);
}

// Populate season dropdown with unique seasons
function populateSeasonDropdown() {
    const seasons = Array.from(new Set(globalData.map(p => p.season))).sort();
    const seasonSelect = document.getElementById('season-select');
    
    seasonSelect.innerHTML = '';
    
    // Add season options
    seasons.forEach(season => {
        const option = document.createElement('option');
        option.value = season;
        option.textContent = season;
        seasonSelect.appendChild(option);
    });
    
    // Set first season as default
    if (seasons.length > 0) {
        seasonSelect.value = seasons[0];
        currentState.filters.season = seasons[0];
    }
}

// Setup filter event listeners
function setupFilters() {
    document.getElementById('season-select').addEventListener('change', (e) => {
        currentState.filters.season = e.target.value;
        applyFilters();
    });

    const searchBox = document.getElementById('search-box');
    const searchDropdown = document.getElementById('search-dropdown');
    let searchHighlightIndex = -1;

    searchBox.addEventListener('input', (e) => {
        const searchTerm = e.target.value.toLowerCase();
        currentState.filters.search = searchTerm;
        
        if (searchTerm.length > 0) {
            // Get unique players for current season
            const currentSeason = currentState.filters.season;
            const seasonPlayers = globalData.filter(p => p.season === currentSeason);
            
            // Filter matching players
            const matches = seasonPlayers
                .filter(p => p.player.toLowerCase().includes(searchTerm))
                .sort((a, b) => {
                    // Prioritize players whose names start with search term
                    const aStarts = a.player.toLowerCase().startsWith(searchTerm);
                    const bStarts = b.player.toLowerCase().startsWith(searchTerm);
                    if (aStarts !== bStarts) return bStarts ? 1 : -1;
                    return a.player.localeCompare(b.player);
                })
                .slice(0, 8); // Limit to 8 suggestions
            
            if (matches.length > 0) {
                searchDropdown.innerHTML = matches.map((player, idx) => `
                    <div class="search-dropdown-item" data-index="${idx}" data-player="${player.player}">
                        <div>
                            <div class="dropdown-player-name">${player.player}</div>
                            <div class="dropdown-player-info">${player.position} • ${player.squad}</div>
                        </div>
                    </div>
                `).join('');
                searchDropdown.classList.add('active');
                searchHighlightIndex = -1;
                
                // Add click handlers to dropdown items
                document.querySelectorAll('.search-dropdown-item').forEach(item => {
                    item.addEventListener('click', () => {
                        searchBox.value = item.dataset.player;
                        currentState.filters.search = item.dataset.player.toLowerCase();
                        searchDropdown.classList.remove('active');
                        applyFilters();
                    });
                });
            } else {
                searchDropdown.classList.remove('active');
            }
        } else {
            searchDropdown.classList.remove('active');
        }
        
        applyFilters();
    });
    
    // Keyboard navigation
    searchBox.addEventListener('keydown', (e) => {
        const items = searchDropdown.querySelectorAll('.search-dropdown-item');
        
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            searchHighlightIndex = Math.min(searchHighlightIndex + 1, items.length - 1);
            updateHighlight(items);
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            searchHighlightIndex = Math.max(searchHighlightIndex - 1, -1);
            updateHighlight(items);
        } else if (e.key === 'Enter' && searchHighlightIndex >= 0) {
            e.preventDefault();
            const selected = items[searchHighlightIndex];
            searchBox.value = selected.dataset.player;
            currentState.filters.search = selected.dataset.player.toLowerCase();
            searchDropdown.classList.remove('active');
            applyFilters();
        } else if (e.key === 'Escape') {
            searchDropdown.classList.remove('active');
            searchHighlightIndex = -1;
        }
    });
    
    // Close dropdown when clicking outside
    document.addEventListener('click', (e) => {
        if (!e.target.closest('.search-wrapper')) {
            searchDropdown.classList.remove('active');
            searchHighlightIndex = -1;
        }
    });
    
    function updateHighlight(items) {
        items.forEach((item, idx) => {
            if (idx === searchHighlightIndex) {
                item.classList.add('highlighted');
                item.scrollIntoView({ block: 'nearest' });
            } else {
                item.classList.remove('highlighted');
            }
        });
    }

    document.getElementById('colorMode').addEventListener('change', (e) => {
        currentState.colorMode = e.target.value;
        renderLegend(filteredData, currentState.colorMode);
        redrawChart();
    });

    document.querySelectorAll('.pos-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            document.querySelectorAll('.pos-btn').forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            currentState.filters.position = e.target.dataset.position;
            applyFilters();
        });
    });
}

// Apply filters
function applyFilters() {
    filteredData = globalData.filter(player => {
        if (currentState.filters.season && player.season !== currentState.filters.season) return false;
        if (currentState.filters.position && player.position !== currentState.filters.position) return false;
        if (currentState.filters.search && !player.player.toLowerCase().includes(currentState.filters.search)) return false;
        return true;
    });

    updateStats();
    renderLegend(filteredData, currentState.colorMode);
    redrawChart();
}

// Update statistics
function updateStats() {
    document.getElementById('stat-total').textContent = globalData.length;
    document.getElementById('stat-filtered').textContent = filteredData.length;
}

// Initialize PCA Chart
function initializePCAChart() {
    redrawChart();
}

// Redraw chart with filtered data
function redrawChart() {
    const container = document.querySelector('.chart-container');
    const svg = document.querySelector('#pca-chart');
    
    // Clear previous chart
    d3.select('#pca-chart').selectAll('*').remove();

    const width = svg.clientWidth;
    const height = svg.clientHeight;
    const margin = { top: 30, right: 30, bottom: 50, left: 60 };

    const chartWidth = width - margin.left - margin.right;
    const chartHeight = height - margin.top - margin.bottom;

    // Scales - use global constant scales
    const xScale = d3.scaleLinear()
        .domain(globalScales.xDomain)
        .range([0, chartWidth]);

    const yScale = d3.scaleLinear()
        .domain(globalScales.yDomain)
        .range([chartHeight, 0]);

    // Build color model based on current color mode
    const colorModel = buildColorModel(filteredData, currentState.colorMode);
    const colorFn = colorModel.colorFn;

    // Create SVG
    const svg_main = d3.select('#pca-chart')
        .attr('width', width)
        .attr('height', height);

    const g = svg_main.append('g')
        .attr('transform', `translate(${margin.left},${margin.top})`);

    // Grid lines
    g.append('g')
        .attr('class', 'grid')
        .attr('opacity', 0.1)
        .call(d3.axisLeft(yScale)
            .tickSize(-chartWidth)
            .tickFormat('')
        );

    // Axes
    g.append('g')
        .attr('transform', `translate(0,${chartHeight})`)
        .call(d3.axisBottom(xScale));

    g.append('g')
        .call(d3.axisLeft(yScale));

    // Axis labels
    g.append('text')
        .attr('x', chartWidth / 2)
        .attr('y', chartHeight + 40)
        .attr('fill', '#00ffff')
        .attr('text-anchor', 'middle')
        .text('PC1 (57.4%)');

    g.append('text')
        .attr('transform', 'rotate(-90)')
        .attr('y', 0 - 40)
        .attr('x', 0 - (chartHeight / 2))
        .attr('fill', '#00ffff')
        .attr('text-anchor', 'middle')
        .text('PC2 (21.0%)');

    // Add points with smooth transition
    g.selectAll('.point')
        .data(filteredData, d => d.id)
        .join(
            enter => enter.append('circle')
                .attr('class', 'point')
                .attr('cx', d => xScale(d.pc1))
                .attr('cy', d => yScale(d.pc2))
                .attr('r', 4)
                .attr('fill', d => colorFn(d))
                .attr('opacity', 0.7)
                .attr('stroke', '#fff')
                .attr('stroke-width', 0.5)
                .style('cursor', 'pointer')
                .on('mouseenter', (event, d) => { showPlayerTooltip(d, event); })
                .on('mousemove', (event, d) => { moveTooltip(event); })
                .on('mouseleave', () => { hidePlayerTooltip(); }),
            update => update
                .transition()
                .duration(300)
                .attr('fill', d => colorFn(d)),
            exit => exit.remove()
        );
}

// Build color model based on mode
function buildColorModel(data, mode) {
    const colorFnMap = {
        position: () => {
            return (d) => colorPalettes.position[d.position] || colorPalettes.position['Unknown'];
        },
        clubs: () => {
            const clubs = [...new Set(data.map(d => d.squad))].sort();
            // Enhanced color palette with 20 distinct colors for Premier League clubs
            const clubColors = [
                '#E60000', '#FFF500', '#003366', '#FF6B35', '#0066CC',
                '#FFFFFF', '#8B0000', '#00AA00', '#FF00FF', '#FFA500',
                '#00FFFF', '#800080', '#C0C0C0', '#008000', '#FF1493',
                '#00CED1', '#FFD700', '#8B4513', '#1E90FF', '#2F4F4F'
            ];
            const scale = d3.scaleOrdinal(clubColors).domain(clubs);
            return (d) => scale(d.squad);
        }
    };

    const colorFn = colorFnMap[mode]();

    // Build legend items
    let legendItems = [];

    if (mode === 'position') {
        const positions = ['GK', 'DF', 'MF', 'FW'];
        legendItems = positions.map(pos => ({
            label: pos,
            color: colorPalettes.position[pos],
            count: data.filter(d => d.position === pos).length
        })).filter(item => item.count > 0);
    } else if (mode === 'clubs') {
        const clubs = [...new Set(data.map(d => d.squad))].sort();
        const scale = d3.scaleOrdinal(d3.schemeSet3).domain(clubs);
        legendItems = clubs.map(club => ({
            label: club,
            color: scale(club),
            count: data.filter(d => d.squad === club).length
        }));
    }

    return { colorFn, legendItems };
}

// Render legend
function renderLegend(data, mode) {
    const legendContainer = document.getElementById('legend');
    const colorModel = buildColorModel(data, mode);
    const modeNames = {
        position: 'Player Position',
        league: 'League',
        clubs: 'Clubs'
    };

    let html = `<div class="legend-title">${modeNames[mode]}</div>`;
    
    colorModel.legendItems.forEach(item => {
        html += `
            <div class="legend-item" data-label="${item.label}">
                <div class="legend-swatch" style="background-color: ${item.color};"></div>
                <div class="legend-label">${item.label}</div>
                <div class="legend-count">${item.count}</div>
            </div>
        `;
    });

    legendContainer.innerHTML = html;

    // Add hover listeners to legend items (only for clubs mode)
    if (mode === 'clubs') {
        document.querySelectorAll('.legend-item').forEach(item => {
            item.addEventListener('mouseenter', (e) => {
                const label = e.currentTarget.dataset.label;
                highlightClubPlayers(label);
            });
            item.addEventListener('mouseleave', () => {
                resetPlayerHighlight();
            });
        });
    }
}

// Update player card
function updatePlayerCard(player) {
    const card = document.getElementById('player-card');
    
    const positionColors = {
        'GK': '#00ff88',
        'DF': '#00ffff',
        'MF': '#ff00ff',
        'FW': '#ffff00'
    };

    const html = `
        <div class="player-card-header">
            <h3>${player.player}</h3>
            <div class="player-info">
                <span>${player.position}</span> • <span>${player.squad}</span>
            </div>
            <div class="player-info">
                ${player.league} • Age: ${player.age || 'N/A'}
            </div>
        </div>
        <div class="player-card-body">
            <div class="player-stat">
                <div class="player-stat-label">Minutes Played</div>
                <div class="player-stat-value">${player.minutes}</div>
            </div>
            
            <div style="border-bottom: 1px solid rgba(0, 255, 200, 0.2); margin: 12px 0; padding-bottom: 12px;">
                <div style="color: #00ffff; font-weight: 600; font-size: 11px; margin-bottom: 8px;">Performance</div>
                <div class="player-stat">
                    <div class="player-stat-label">Goals/90</div>
                    <div class="player-stat-value">${player.goals_per90.toFixed(2)}</div>
                </div>
                <div class="player-stat">
                    <div class="player-stat-label">Assists/90</div>
                    <div class="player-stat-value">${player.assists_per90.toFixed(2)}</div>
                </div>
                <div class="player-stat">
                    <div class="player-stat-label">xG/90</div>
                    <div class="player-stat-value">${player.xg_per90.toFixed(2)}</div>
                </div>
                <div class="player-stat">
                    <div class="player-stat-label">xA/90</div>
                    <div class="player-stat-value">${player.xa_per90.toFixed(2)}</div>
                </div>
            </div>

            <div style="border-bottom: 1px solid rgba(0, 255, 200, 0.2); margin: 12px 0; padding-bottom: 12px;">
                <div style="color: #00ffff; font-weight: 600; font-size: 11px; margin-bottom: 8px;">Possession</div>
                <div class="player-stat">
                    <div class="player-stat-label">Progressive Passes/90</div>
                    <div class="player-stat-value">${player.prgp_per90.toFixed(2)}</div>
                </div>
                <div class="player-stat">
                    <div class="player-stat-label">Progressive Carries/90</div>
                    <div class="player-stat-value">${player.prgc_per90.toFixed(2)}</div>
                </div>
                <div class="player-stat">
                    <div class="player-stat-label">Shot Creating Actions/90</div>
                    <div class="player-stat-value">${player.sca_per90.toFixed(2)}</div>
                </div>
            </div>

            <div style="text-align: center; padding-top: 12px; border-top: 1px solid rgba(0, 255, 200, 0.2);">
                <div style="font-size: 11px; color: #888;">Cluster: <span style="color: #00ff88;">${player.cluster}</span></div>
            </div>
        </div>
    `;
    
    card.innerHTML = html;
}

// Update player card on right sidebar
function getValueColor(normalized) {
    // normalized: 0 to 1 (0=lowest, 1=highest)
    // Red for low values, green for high values
    // Using darker shades for lower values, lighter for higher
    
    if (normalized < 0.5) {
        // Red side: dark red to medium red
        const intensity = normalized * 2; // 0 to 1 for red side
        const r = Math.round(200 + intensity * 55); // 200-255
        const g = Math.round(20 + intensity * 40); // 20-60
        const b = Math.round(20 + intensity * 40); // 20-60
        return `rgb(${r}, ${g}, ${b})`;
    } else {
        // Green side: medium green to bright green
        const intensity = (normalized - 0.5) * 2; // 0 to 1 for green side
        const r = Math.round(100 - intensity * 80); // 100-20
        const g = Math.round(200 + intensity * 55); // 200-255
        const b = Math.round(100 - intensity * 80); // 100-20
        return `rgb(${r}, ${g}, ${b})`;
    }
}

function updatePlayerCard(d) {
    const card = document.getElementById('player-card');
    
    const stats = [
        { label: 'Goals/90', value: d.goals_per90 || 0, max: 1.5 },
        { label: 'Assists/90', value: d.assists_per90 || 0, max: 1.0 },
        { label: 'xG/90', value: d.xg_per90 || 0, max: 0.8 },
        { label: 'xA/90', value: d.xa_per90 || 0, max: 0.6 },
        { label: 'Passes/90', value: d.passes_per90 || 0, max: 100 },
        { label: 'Pass Comp %', value: d.pass_completion || 0, max: 100 },
        { label: 'Prog Pass/90', value: d.prgp_per90 || 0, max: 15 },
        { label: 'Prog Carry/90', value: d.prgc_per90 || 0, max: 8 },
        { label: 'Tackles', value: d.tackles !== undefined ? d.tackles : 0, max: 150 },
        { label: 'Interceptions', value: d.interceptions !== undefined ? d.interceptions : 0, max: 100 },
        { label: 'Blocks', value: d.blocks !== undefined ? d.blocks : 0, max: 100 }
    ];
    
    const statBars = stats.map(stat => {
        const normalized = Math.min(stat.value / stat.max, 1);
        const percentage = normalized * 100;
        const barColor = getValueColor(normalized);
        return `
            <div class="stat-bar-item">
                <div class="stat-bar-label">${stat.label}</div>
                <div class="stat-bar-container">
                    <div class="stat-bar-fill" style="width: ${percentage}%; background: ${barColor};"></div>
                </div>
                <div class="stat-bar-value">${stat.label.includes('%') ? stat.value.toFixed(1) : stat.label.includes('/90') ? stat.value.toFixed(2) : Math.round(stat.value)}</div>
            </div>
        `;
    }).join('');
    
    const html = `
        <div class="player-card-header">
            <h3>${d.player}</h3>
            <div class="player-info">
                <span>${d.position}</span> • <span>${d.squad}</span>
            </div>
            <div class="player-info">
                Season: ${d.season} • Age: ${d.age} • Minutes: ${d.minutes}
            </div>
        </div>
        <div class="player-card-body">
            <div class="stats-bars-container">
                ${statBars}
            </div>
            <div style="text-align: center; padding-top: 12px; border-top: 1px solid rgba(0, 255, 200, 0.2);">
                <div style="font-size: 11px; color: #888;">Cluster: <span style="color: #00ff88;">${d.cluster}</span></div>
            </div>
        </div>
    `;
    
    card.innerHTML = html;
}

// Hover tooltip functions
function showPlayerTooltip(d, event) {
    // Update player card on the right
    updatePlayerCard(d);
    
    // Create tooltip if it doesn't exist
    let tooltip = document.getElementById('player-tooltip');
    if (!tooltip) {
        tooltip = document.createElement('div');
        tooltip.id = 'player-tooltip';
        tooltip.style.cssText = `
            position: fixed;
            background: rgba(15, 30, 55, 0.98);
            border: 2px solid #00ff88;
            border-radius: 8px;
            padding: 14px 18px;
            color: #fff;
            font-size: 11px;
            font-family: 'Courier New', monospace;
            pointer-events: none;
            z-index: 10000;
            box-shadow: 0 0 25px rgba(0, 255, 136, 0.4);
            max-width: 320px;
            backdrop-filter: blur(5px);
        `;
        document.body.appendChild(tooltip);
    }
    
    // Build player info
    const playerInfo = `
        <div style="font-weight: bold; color: #00ff88; font-size: 12px; margin-bottom: 8px;">${d.player}</div>
        <div style="color: #00ffff; font-size: 10px; margin-bottom: 6px;">${d.position} • ${d.squad} • Season: ${d.season}</div>
        <div style="color: #aaa; font-size: 10px; margin-bottom: 8px; border-bottom: 1px solid #333; padding-bottom: 6px;">Age: ${d.age} • Minutes: ${d.minutes}</div>
        <div style="color: #fff; font-size: 10px; line-height: 1.6;">
            <div><span style="color: #00ff88;">Goals/90:</span> ${d.goals_per90.toFixed(3)}</div>
            <div><span style="color: #00ff88;">Assists/90:</span> ${d.assists_per90.toFixed(3)}</div>
            <div><span style="color: #00ff88;">xG/90:</span> ${d.xg_per90.toFixed(3)}</div>
            <div><span style="color: #00ff88;">xA/90:</span> ${d.xa_per90.toFixed(3)}</div>
            <div style="margin-top: 6px; border-top: 1px solid #333; padding-top: 6px;">
                <div><span style="color: #00ff88;">Prog Pass/90:</span> ${d.prgp_per90.toFixed(3)}</div>
                <div><span style="color: #00ff88;">Prog Carry/90:</span> ${d.prgc_per90.toFixed(3)}</div>
                <div><span style="color: #00ff88;">Passes/90:</span> ${d.passes_per90.toFixed(3)}</div>
                <div><span style="color: #00ff88;">Pass Comp:</span> ${d.pass_completion.toFixed(1)}%</div>
            </div>
            <div style="margin-top: 6px; border-top: 1px solid #333; padding-top: 6px;">
                <div><span style="color: #00ff88;">Tackles:</span> ${d.tackles !== undefined ? d.tackles : 0}</div>
                <div><span style="color: #00ff88;">Interceptions:</span> ${d.interceptions !== undefined ? d.interceptions : 0}</div>
                <div><span style="color: #00ff88;">Blocks:</span> ${d.blocks !== undefined ? d.blocks : 0}</div>
            </div>
        </div>
    `;
    
    tooltip.innerHTML = playerInfo;
    tooltip.style.display = 'block';
    moveTooltip(event);
}

function moveTooltip(event) {
    const tooltip = document.getElementById('player-tooltip');
    if (tooltip) {
        tooltip.style.left = (event.clientX + 15) + 'px';
        tooltip.style.top = (event.clientY + 15) + 'px';
    }
}

function hidePlayerTooltip() {
    const tooltip = document.getElementById('player-tooltip');
    if (tooltip) {
        tooltip.style.display = 'none';
    }
}

// Highlight players from a specific club
function highlightClubPlayers(clubName) {
    d3.selectAll('.point')
        .style('opacity', d => d.squad === clubName ? 1.0 : 0.15)
        .style('stroke-width', d => d.squad === clubName ? 2 : 0.5);
}

// Reset all player highlighting
function resetPlayerHighlight() {
    d3.selectAll('.point')
        .style('opacity', 0.7)
        .style('stroke-width', 0.5);
}
