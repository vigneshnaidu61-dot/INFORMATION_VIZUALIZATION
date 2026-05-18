// State management
let allData = [];
let selectedPlayers = { player1: null, player2: null };
let currentSeason = null;
let availableSeasons = [];

// Stats to display
const stats = ['goals_per90', 'assists_per90', 'xg_per90', 'xa_per90', 'passes_per90', 'pass_completion', 'prgp_per90', 'prgc_per90', 'tackles', 'interceptions', 'blocks'];

const statLabels = {
    'goals_per90': 'Goals/90',
    'assists_per90': 'Assists/90',
    'xg_per90': 'xG/90',
    'xa_per90': 'xA/90',
    'passes_per90': 'Passes/90',
    'pass_completion': 'Pass Comp %',
    'prgp_per90': 'Prog Pass/90',
    'prgc_per90': 'Prog Carry/90',
    'tackles': 'Tackles',
    'interceptions': 'Interceptions',
    'blocks': 'Blocks'
};

// Load data and initialize
async function loadData() {
    try {
        const response = await fetch('pca_points.json');
        allData = await response.json();
        
        // Get available seasons and sort
        availableSeasons = [...new Set(allData.map(d => d.season))].sort();
        
        // Set current season to latest available
        if (availableSeasons.length > 0) {
            currentSeason = availableSeasons[availableSeasons.length - 1];
        }
        
        console.log('Data loaded:', allData.length, 'players');
        console.log('Available seasons:', availableSeasons);
        console.log('Current season:', currentSeason);
        
        setupSeasonSelector();
        setupEventListeners();
    } catch (error) {
        console.error('Error loading data:', error);
    }
}

// Setup season dropdown
function setupSeasonSelector() {
    const selector = document.getElementById('seasonSelector');
    selector.innerHTML = '';
    
    availableSeasons.forEach(season => {
        const option = document.createElement('option');
        option.value = season;
        option.textContent = season;
        if (season === currentSeason) {
            option.selected = true;
        }
        selector.appendChild(option);
    });
    
    selector.addEventListener('change', (e) => {
        currentSeason = e.target.value;
        // Clear search inputs and selected players when season changes
        document.getElementById('searchInput1').value = '';
        document.getElementById('searchInput2').value = '';
        document.getElementById('suggestions1').innerHTML = '';
        document.getElementById('suggestions2').innerHTML = '';
        document.getElementById('suggestions1').classList.remove('show');
        document.getElementById('suggestions2').classList.remove('show');
        selectedPlayers = { player1: null, player2: null };
        updateSelectedPlayersDisplay();
        clearChart();
    });
}

// Setup event listeners for search
function setupEventListeners() {
    const searchInput1 = document.getElementById('searchInput1');
    const searchInput2 = document.getElementById('searchInput2');
    const suggestions1 = document.getElementById('suggestions1');
    const suggestions2 = document.getElementById('suggestions2');
    
    searchInput1.addEventListener('input', (e) => {
        handleSearch(e.target.value, 1, suggestions1);
    });
    
    searchInput1.addEventListener('focus', (e) => {
        if (e.target.value.length > 0) {
            handleSearch(e.target.value, 1, suggestions1);
        }
    });
    
    searchInput2.addEventListener('input', (e) => {
        handleSearch(e.target.value, 2, suggestions2);
    });
    
    searchInput2.addEventListener('focus', (e) => {
        if (e.target.value.length > 0) {
            handleSearch(e.target.value, 2, suggestions2);
        }
    });
    
    // Close suggestions when clicking elsewhere
    document.addEventListener('click', (e) => {
        if (!e.target.closest('.search-input-wrapper')) {
            suggestions1.classList.remove('show');
            suggestions2.classList.remove('show');
        }
    });
    
    document.getElementById('clearBtn').addEventListener('click', clearSelection);
}

// Handle search functionality
function handleSearch(query, playerNum, suggestionsDiv) {
    if (!query.trim()) {
        suggestionsDiv.innerHTML = '';
        suggestionsDiv.classList.remove('show');
        return;
    }
    
    // Filter data by current season
    const seasonData = allData.filter(d => d.season === currentSeason);
    
    // Search for players
    const matches = seasonData
        .filter(d => d.player.toLowerCase().includes(query.toLowerCase()))
        .slice(0, 10);
    
    if (matches.length === 0) {
        suggestionsDiv.innerHTML = '<div class="suggestion-item">No players found</div>';
        suggestionsDiv.classList.add('show');
        return;
    }
    
    suggestionsDiv.innerHTML = matches.map(player => `
        <div class="suggestion-item" onclick="selectPlayer(${playerNum}, '${player.player.replace(/'/g, "\\'")}')">${player.player}</div>
    `).join('');
    suggestionsDiv.classList.add('show');
}

// Select a player
function selectPlayer(playerNum, playerName) {
    const seasonData = allData.filter(d => d.season === currentSeason);
    const playerData = seasonData.find(d => d.player === playerName);
    
    if (playerData) {
        selectedPlayers[`player${playerNum}`] = playerData;
        document.getElementById(`searchInput${playerNum}`).value = playerName;
        document.getElementById(`suggestions${playerNum}`).classList.remove('show');
        updateSelectedPlayersDisplay();
        
        // Draw chart if both players selected
        if (selectedPlayers.player1 && selectedPlayers.player2) {
            drawRadarChart();
        }
    }
}

// Update UI to show selected players
function updateSelectedPlayersDisplay() {
    const container = document.getElementById('selectedPlayers');
    container.innerHTML = '';
    
    if (selectedPlayers.player1) {
        container.innerHTML += `
            <div class="player-badge player1">
                ${selectedPlayers.player1.player}
                <button class="badge-remove" onclick="removePlayer(1)">×</button>
            </div>
        `;
    }
    
    if (selectedPlayers.player2) {
        container.innerHTML += `
            <div class="player-badge player2">
                ${selectedPlayers.player2.player}
                <button class="badge-remove" onclick="removePlayer(2)">×</button>
            </div>
        `;
    }
    
    if (selectedPlayers.player1 || selectedPlayers.player2) {
        container.style.display = 'flex';
        document.getElementById('clearBtn').style.display = 'block';
    } else {
        container.style.display = 'none';
        document.getElementById('clearBtn').style.display = 'none';
    }
}

// Remove a player
function removePlayer(playerNum) {
    selectedPlayers[`player${playerNum}`] = null;
    document.getElementById(`searchInput${playerNum}`).value = '';
    updateSelectedPlayersDisplay();
    clearChart();
}

// Clear all selections
function clearSelection() {
    selectedPlayers = { player1: null, player2: null };
    document.getElementById('searchInput1').value = '';
    document.getElementById('searchInput2').value = '';
    updateSelectedPlayersDisplay();
    clearChart();
}

// Clear chart display
function clearChart() {
    document.getElementById('playerCard1').style.display = 'none';
    document.getElementById('playerCard2').style.display = 'none';
    document.getElementById('emptyState').style.display = 'block';
    document.getElementById('radar-svg').innerHTML = '';
}

// Draw radar chart
function drawRadarChart() {
    if (!selectedPlayers.player1 || !selectedPlayers.player2) {
        return;
    }
    
    document.getElementById('emptyState').style.display = 'none';
    document.getElementById('playerCard1').style.display = 'block';
    document.getElementById('playerCard2').style.display = 'block';
    
    // Update player info panels
    updatePlayerCard(1, selectedPlayers.player1);
    updatePlayerCard(2, selectedPlayers.player2);
    
    // Get normalized stats
    const seasonData = allData.filter(d => d.season === currentSeason);
    const normalizedData1 = getNormalizedStats(selectedPlayers.player1, seasonData);
    const normalizedData2 = getNormalizedStats(selectedPlayers.player2, seasonData);
    
    // D3 radar chart
    const svg = d3.select('#radar-svg');
    svg.selectAll('*').remove();
    
    const width = 500;
    const height = 500;
    const radius = Math.min(width, height) / 2 - 60;
    const angleSlice = (Math.PI * 2) / stats.length;
    
    const g = svg.append('g')
        .attr('transform', `translate(${width/2},${height/2})`);
    
    // Draw background circles and grid
    const levels = 5;
    for (let i = 1; i <= levels; i++) {
        const r = (radius / levels) * i;
        g.append('circle')
            .attr('r', r)
            .attr('class', 'level')
            .style('fill', 'none')
            .style('stroke', '#00ffcc')
            .style('stroke-opacity', 0.1)
            .style('stroke-width', 1);
        
        // Add level labels
        g.append('text')
            .attr('x', r + 5)
            .attr('y', -5)
            .attr('text-anchor', 'start')
            .style('font-size', '10px')
            .style('fill', '#666')
            .text((i / levels).toFixed(1));
    }
    
    // Draw axes and labels
    const axes = g.selectAll('.axis')
        .data(stats)
        .enter().append('g')
        .attr('class', 'axis');
    
    axes.append('line')
        .attr('x1', 0)
        .attr('y1', 0)
        .attr('x2', (d, i) => radius * Math.cos(angleSlice * i - Math.PI / 2))
        .attr('y2', (d, i) => radius * Math.sin(angleSlice * i - Math.PI / 2))
        .style('stroke', '#00ffcc')
        .style('stroke-opacity', 0.3)
        .style('stroke-width', 1);
    
    axes.append('text')
        .attr('x', (d, i) => (radius + 30) * Math.cos(angleSlice * i - Math.PI / 2))
        .attr('y', (d, i) => (radius + 30) * Math.sin(angleSlice * i - Math.PI / 2))
        .attr('text-anchor', 'middle')
        .attr('dy', '0.35em')
        .style('font-size', '11px')
        .style('fill', '#00ff88')
        .text((d, i) => statLabels[d]);
    
    // Draw player 1 polygon (Cyan)
    const points1 = normalizedData1.map((d, i) => [
        radius * d * Math.cos(angleSlice * i - Math.PI / 2),
        radius * d * Math.sin(angleSlice * i - Math.PI / 2)
    ]);
    
    g.append('polygon')
        .attr('points', points1.map(p => p.join(',')).join(' '))
        .style('fill', '#00ffcc')
        .style('fill-opacity', 0.25)
        .style('stroke', '#00ffcc')
        .style('stroke-width', 2);
    
    // Draw player 2 polygon (Orange)
    const points2 = normalizedData2.map((d, i) => [
        radius * d * Math.cos(angleSlice * i - Math.PI / 2),
        radius * d * Math.sin(angleSlice * i - Math.PI / 2)
    ]);
    
    g.append('polygon')
        .attr('points', points2.map(p => p.join(',')).join(' '))
        .style('fill', '#ff9500')
        .style('fill-opacity', 0.25)
        .style('stroke', '#ff9500')
        .style('stroke-width', 2);
    
}

// Get normalized stats for a player
function getNormalizedStats(player, seasonData) {
    return stats.map(stat => {
        const values = seasonData.map(d => d[stat]).filter(v => !isNaN(v));
        const min = Math.min(...values);
        const max = Math.max(...values);
        const range = max - min || 1;
        const normalized = (player[stat] - min) / range;
        return Math.max(0, Math.min(1, normalized));
    });
}

// Update player info card
function updatePlayerCard(playerNum, playerData) {
    const card = document.getElementById(`playerCard${playerNum}`);
    document.getElementById(`player${playerNum}Name`).textContent = playerData.player;
    document.getElementById(`player${playerNum}Info`).textContent = `${playerData.position || 'N/A'} • ${playerData.season || 'N/A'}`;
    
    const statsDiv = document.getElementById(`player${playerNum}Stats`);
    statsDiv.innerHTML = '';
    
    // Group stats by category
    const offensiveStats = ['goals_per90', 'assists_per90', 'xg_per90', 'xa_per90'];
    const passingStats = ['passes_per90', 'pass_completion', 'prgp_per90', 'prgc_per90'];
    const defensiveStats = ['tackles', 'interceptions', 'blocks'];
    
    const addSection = (title, statKeys) => {
        statsDiv.innerHTML += `<div class="stat-section"><h4>${title}</h4>${statKeys.map(stat => `
            <div class="stat-row">
                <span class="stat-label">${statLabels[stat]}</span>
                <span class="stat-value">${(playerData[stat] || 0).toFixed(2)}</span>
            </div>
        `).join('')}</div>`;
    };
    
    addSection('Offensive', offensiveStats);
    addSection('Passing', passingStats);
    addSection('Defensive', defensiveStats);
}

// Initialize when page loads
document.addEventListener('DOMContentLoaded', loadData);
