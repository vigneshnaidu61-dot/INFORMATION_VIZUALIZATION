// Load data and initialize visualization
let allData = [];
let selectedPlayers = [];
let currentSeason = '2023-24';
let searchQuery = '';

const STATS = [
    { key: 'goals_per90', label: 'Goals/90', type: 'per90' },
    { key: 'assists_per90', label: 'Assists/90', type: 'per90' },
    { key: 'xg_per90', label: 'xG/90', type: 'per90' },
    { key: 'xa_per90', label: 'xA/90', type: 'per90' },
    { key: 'passes_per90', label: 'Passes/90', type: 'per90' },
    { key: 'pass_completion', label: 'Pass Comp %', type: 'percent' },
    { key: 'prgp_per90', label: 'Prog Pass/90', type: 'per90' },
    { key: 'prgc_per90', label: 'Prog Carry/90', type: 'per90' },
    { key: 'tackles', label: 'Tackles', type: 'total' },
    { key: 'interceptions', label: 'Interceptions', type: 'total' },
    { key: 'blocks', label: 'Blocks', type: 'total' }
];

const POSITION_COLORS = {
    'DF': '#FF3366',
    'MF': '#00FFFF',
    'FW': '#FFD700',
    'GK': '#95E1D3'
};

// Load data
fetch(`../data/processed/pca_points.json?t=${Date.now()}`)
    .then(r => r.json())
    .then(data => {
        allData = data;
        loadRandomPlayers();
        setupEventListeners();
        updateVisualization();
    })
    .catch(err => console.error('Error loading data:', err));

function loadRandomPlayers() {
    // Get players from current season
    const seasonPlayers = allData.filter(d => d.season === currentSeason);
    
    // Shuffle and select 20 random players
    const shuffled = seasonPlayers.sort(() => Math.random() - 0.5);
    selectedPlayers = shuffled.slice(0, Math.min(20, shuffled.length));
    
    updateSelectedList();
}

function setupEventListeners() {
    // Season selector
    document.getElementById('seasonSelect').addEventListener('change', (e) => {
        currentSeason = e.target.value;
        loadRandomPlayers();
        updateVisualization();
    });

    // Search and add player
    const searchInput = document.getElementById('searchInput');
    const suggestionsContainer = document.getElementById('suggestions');

    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value.toLowerCase().trim();
        
        if (searchQuery.length < 1) {
            suggestionsContainer.innerHTML = '';
            suggestionsContainer.style.display = 'none';
            return;
        }

        // Get available players for current season
        const seasonPlayers = allData.filter(d => d.season === currentSeason);
        const suggestions = seasonPlayers.filter(d =>
            d.player.toLowerCase().includes(searchQuery) &&
            !selectedPlayers.some(p => p.id === d.id)
        ).slice(0, 8);

        if (suggestions.length > 0) {
            suggestionsContainer.innerHTML = suggestions.map((player, idx) => `
                <div class="suggestion-item" data-index="${idx}">
                    <strong>${player.player}</strong> • ${player.position} • ${player.squad}
                </div>
            `).join('');
            suggestionsContainer.style.display = 'block';

            document.querySelectorAll('.suggestion-item').forEach(item => {
                item.addEventListener('click', () => {
                    addPlayer(suggestions[parseInt(item.dataset.index)]);
                    searchInput.value = '';
                    searchQuery = '';
                    suggestionsContainer.innerHTML = '';
                    suggestionsContainer.style.display = 'none';
                });
            });
        } else {
            suggestionsContainer.style.display = 'none';
        }
    });

    // Hide suggestions when clicking outside
    document.addEventListener('click', (e) => {
        if (!e.target.closest('.search-container')) {
            suggestionsContainer.style.display = 'none';
        }
    });
}

function filterData() {
    return selectedPlayers;
}

function getPaginatedData() {
    return filterData();
}

function addPlayer(player) {
    if (!selectedPlayers.some(p => p.id === player.id)) {
        selectedPlayers.push(player);
        updateVisualization();
        updateSelectedList();
    }
}

function removePlayer(playerId) {
    selectedPlayers = selectedPlayers.filter(p => p.id !== playerId);
    updateVisualization();
    updateSelectedList();
}

function updateSelectedList() {
    const listContainer = document.getElementById('selectedList');
    if (selectedPlayers.length === 0) {
        listContainer.innerHTML = '<div style="color: #666; font-size: 11px;">No players added. Search and click to add.</div>';
        return;
    }

    listContainer.innerHTML = selectedPlayers.map(player => `
        <div class="selected-player-item">
            <div style="flex: 1;">
                <div style="font-weight: 600; font-size: 12px;">${player.player}</div>
                <div style="font-size: 10px; color: #888;">${player.position} • ${player.squad}</div>
            </div>
            <button class="remove-btn" data-id="${player.id}" style="background: none; border: none; color: #FF3366; cursor: pointer; font-size: 16px;">×</button>
        </div>
    `).join('');

    document.querySelectorAll('.remove-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            removePlayer(parseInt(btn.dataset.id));
        });
    });
}

function getPositionColor(position) {
    return POSITION_COLORS[position] || '#888888';
}

function updateVisualization() {
    const paging = getPaginatedData();
    
    document.getElementById('playerCount').textContent = paging.length;

    if (paging.length === 0) {
        document.getElementById('pcp-container').innerHTML = '<div style="padding: 20px; text-align: center; color: #888;">Add players to see the visualization.</div>';
        return;
    }

    drawPCP(paging);
}

function drawPCP(data) {
    const container = document.getElementById('pcp-container');
    container.innerHTML = '';

    const margin = { top: 40, right: 100, bottom: 40, left: 200 };
    const width = container.clientWidth - margin.left - margin.right;
    const height = container.clientHeight - margin.top - margin.bottom;

    const svg = d3.select('#pcp-container')
        .append('svg')
        .attr('width', width + margin.left + margin.right)
        .attr('height', height + margin.top + margin.bottom)
        .append('g')
        .attr('transform', `translate(${margin.left},${margin.top})`);

    // Create a vertical scale for players (for alignment)
    const playerScale = d3.scaleBand()
        .domain(d3.range(data.length))
        .range([0, height])
        .padding(0.3);

    // Create scales for each stat
    const scales = {};
    STATS.forEach((stat, i) => {
        const values = data.map(d => d[stat.key] || 0).filter(v => v !== null && !isNaN(v));
        const min = Math.min(...values, 0);
        const max = Math.max(...values);
        const padding = (max - min) * 0.1;

        scales[stat.key] = d3.scaleLinear()
            .domain([min - padding, max + padding])
            .range([height, 0]);
    });

    // Draw axes
    const x = d3.scalePoint()
        .domain(STATS.map(s => s.key))
        .range([0, width])
        .padding(1);

    // Draw player name axis on the left
    svg.append('line')
        .attr('x1', -20)
        .attr('y1', 0)
        .attr('x2', -20)
        .attr('y2', height)
        .attr('stroke', 'rgba(0, 255, 204, 0.2)')
        .attr('stroke-width', 1);

    svg.append('text')
        .attr('x', -20)
        .attr('y', -15)
        .attr('text-anchor', 'middle')
        .attr('fill', '#00ff88')
        .attr('font-weight', 600)
        .attr('font-size', 12)
        .text('Player');

    // Draw player names
    svg.selectAll('.player-label')
        .data(data)
        .enter()
        .append('text')
        .attr('class', 'player-label')
        .attr('x', -30)
        .attr('y', (d, i) => playerScale(i) + playerScale.bandwidth() / 2 + 4)
        .attr('text-anchor', 'end')
        .attr('font-size', 11)
        .text(d => d.player)
        .style('cursor', 'pointer')
        .on('mouseover', function(event, d) {
            highlightPlayer(d);
            showTooltip(event, d);
        })
        .on('mouseout', function() {
            unhighlightPlayer();
            hideTooltip();
        });

    // Draw stat axes
    STATS.forEach((stat, i) => {
        const xPos = x(stat.key);

        // Axis line
        svg.append('line')
            .attr('class', 'pcp-axis')
            .attr('x1', xPos)
            .attr('y1', 0)
            .attr('x2', xPos)
            .attr('y2', height)
            .attr('stroke', 'rgba(0, 255, 204, 0.2)')
            .attr('stroke-width', 1);

        // Axis label
        svg.append('text')
            .attr('class', 'pcp-axis')
            .attr('x', xPos)
            .attr('y', -15)
            .attr('text-anchor', 'middle')
            .attr('fill', '#00ff88')
            .attr('font-weight', 600)
            .attr('font-size', 12)
            .text(stat.label);

        // Scale ticks
        const ticks = scales[stat.key].ticks(4);
        ticks.forEach(tick => {
            svg.append('text')
                .attr('class', 'pcp-axis')
                .attr('x', xPos - 8)
                .attr('y', scales[stat.key](tick) + 4)
                .attr('text-anchor', 'end')
                .attr('fill', '#666')
                .attr('font-size', 10)
                .text(tick.toFixed(1));
        });
    });

    // Draw lines for each player
    svg.selectAll('.pcp-line')
        .data(data)
        .enter()
        .append('polyline')
        .attr('class', 'pcp-line')
        .attr('points', (d, i) => {
            const points = [];
            
            // Start from player name position
            points.push([-20, playerScale(i) + playerScale.bandwidth() / 2]);
            
            // Add points for each stat
            STATS.forEach((stat, j) => {
                const xPos = x(stat.key);
                const yPos = scales[stat.key](d[stat.key] || 0);
                points.push([xPos, yPos]);
            });
            
            return points.map(p => p.join(',')).join(' ');
        })
        .attr('stroke', d => getPositionColor(d.position))
        .style('cursor', 'pointer')
        .on('mouseover', function(event, d) {
            highlightPlayer(d);
            showTooltip(event, d);
        })
        .on('mouseout', function() {
            unhighlightPlayer();
            hideTooltip();
        });

    // Add legend
    const legend = svg.append('g')
        .attr('transform', `translate(${width + 20}, 0)`);

    const positions = [...new Set(data.map(d => d.position))].sort();
    positions.forEach((pos, i) => {
        legend.append('circle')
            .attr('cx', 0)
            .attr('cy', i * 20)
            .attr('r', 4)
            .attr('fill', getPositionColor(pos));

        legend.append('text')
            .attr('x', 12)
            .attr('y', i * 20 + 4)
            .attr('font-size', 11)
            .attr('fill', '#888')
            .text(pos);
    });
}

function highlightPlayer(player) {
    d3.selectAll('.pcp-line')
        .style('stroke-width', d => d === player ? 3 : 1.5)
        .style('opacity', d => d === player ? 1 : 0.15);

    d3.selectAll('.player-label')
        .style('opacity', (d, i) => d === player ? 1 : 0.3)
        .style('font-weight', d => d === player ? 700 : 400);
}

function unhighlightPlayer() {
    d3.selectAll('.pcp-line')
        .style('stroke-width', 1.5)
        .style('opacity', 0.5);

    d3.selectAll('.player-label')
        .style('opacity', 1)
        .style('font-weight', 400);
}

function showTooltip(event, player) {
    const tooltip = document.getElementById('tooltip');
    let html = `<div class="pcp-tooltip-title">${player.player}</div>`;
    html += `<div class="pcp-tooltip-stat"><strong>${player.position}</strong> • ${player.squad} • ${player.season}</div>`;
    html += `<div class="pcp-tooltip-stat">Age: ${player.age} | Minutes: ${player.minutes}</div>`;
    html += `<hr style="border: none; border-top: 1px solid rgba(0, 255, 204, 0.2); margin: 6px 0;">`;

    STATS.forEach(stat => {
        const value = player[stat.key] || 0;
        let display = '';
        if (stat.type === 'percent') {
            display = value.toFixed(1) + '%';
        } else if (stat.type === 'per90') {
            display = value.toFixed(2);
        } else {
            display = Math.round(value);
        }
        html += `<div class="pcp-tooltip-stat">${stat.label}: <strong>${display}</strong></div>`;
    });

    tooltip.innerHTML = html;
    tooltip.style.display = 'block';
    tooltip.style.left = (event.pageX + 10) + 'px';
    tooltip.style.top = (event.pageY + 10) + 'px';
}

function hideTooltip() {
    document.getElementById('tooltip').style.display = 'none';
}

// Tooltip follow mouse
document.addEventListener('mousemove', (e) => {
    const tooltip = document.getElementById('tooltip');
    if (tooltip.style.display === 'block') {
        tooltip.style.left = (e.pageX + 10) + 'px';
        tooltip.style.top = (e.pageY + 10) + 'px';
    }
});
