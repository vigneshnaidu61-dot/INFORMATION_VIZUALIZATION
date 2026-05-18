// D3 Visualization with viewBox
function drawVVS() {
    // Define dimensions
    const width = 1200;
    const height = 1200;

    // Create SVG with viewBox
    const svg = d3.select("main")
        .append("svg")
        .attr("viewBox", [0, 0, width, height])
        .style("width", "100%")
        .style("height", "100%")
        .style("background-color", "white");

    // Create a centered group
    const g = svg.append("g")
        .attr("transform", `translate(${width / 2},${height / 2})`);

    // Create tooltip div
    const tooltip = d3.select("body")
        .append("div")
        .style("position", "absolute")
        .style("background-color", "rgba(0, 0, 0, 0.85)")
        .style("color", "white")
        .style("padding", "10px 12px")
        .style("border-radius", "4px")
        .style("font-size", "12px")
        .style("font-family", "Arial, sans-serif")
        .style("pointer-events", "none")
        .style("z-index", "10000")
        .style("display", "none")
        .style("max-width", "250px");

    // Load graph data
    d3.json("public/bw_graph_final.json").then(data => {
        console.log("Graph loaded");
        
        // Store nodes and links in separate arrays
        const nodes = data.nodes;
        const links = data.links;

        console.log("Nodes:", nodes.length);
        console.log("Links:", links.length);

        // Process data with tooltip
        processAndVisualize(g, nodes, links, width, height, tooltip);

    }).catch(error => {
        console.error("Error loading graph:", error);
    });
}

// Function to process and visualize the graph
function processAndVisualize(g, nodes, links, width, height, tooltip) {
    console.log("Processing and visualizing graph...");
    
    // Step 1: Sort nodes alphabetically by station name
    nodes.sort((a, b) => a.station.localeCompare(b.station));
    console.log("Nodes sorted alphabetically");

    // Step 2: Compute circular layout
    const cx = 0; // Center x (relative to centered group)
    const cy = 0; // Center y (relative to centered group)
    const radius = 450;
    const angleSlice = (2 * Math.PI) / nodes.length;

    // Assign x, y positions to each node
    nodes.forEach((node, index) => {
        const angle = index * angleSlice;
        node.x = cx + radius * Math.cos(angle);
        node.y = cy + radius * Math.sin(angle);
    });

    console.log("Circular layout computed");
    console.log("Sample node:", nodes[0]);

    // Step 3: Create a scale for node radius based on average delay
    const delays = nodes.map(d => {
        // Calculate average delay across all S-Bahn lines
        const delayValues = Object.values(d.delays).filter(v => v !== null && v !== undefined);
        return delayValues.length > 0 ? delayValues.reduce((a, b) => a + b, 0) / delayValues.length : 0;
    });
    const delayExtent = d3.extent(delays);
    const radiusScale = d3.scaleLinear()
        .domain(delayExtent)
        .range([3, 12]); // Node radius from 3px to 12px based on delay

    console.log("Delay extent:", delayExtent);
    console.log("Radius scale domain:", delayExtent, "range: [3, 12]");

    // Step 3: Draw nodes as circles with radius based on average delay
    g.append("g")
        .attr("class", "nodes")
        .selectAll("circle")
        .data(nodes)
        .enter()
        .append("circle")
        .attr("cx", d => d.x)
        .attr("cy", d => d.y)
        .attr("r", d => {
            const delayValues = Object.values(d.delays).filter(v => v !== null && v !== undefined);
            const avgDelay = delayValues.length > 0 ? delayValues.reduce((a, b) => a + b, 0) / delayValues.length : 0;
            return radiusScale(avgDelay);
        })
        .attr("fill", "white")
        .attr("stroke", "black")
        .attr("stroke-width", 1.5);

    console.log("Nodes drawn successfully!");

    // Step 4: Draw text labels outside the circle with improved styling
    const labelOffset = 50; // Distance from center for label positioning

    g.append("g")
        .attr("class", "labels")
        .selectAll("text")
        .data(nodes)
        .enter()
        .append("text")
        .attr("x", (d, i) => {
            const angle = i * angleSlice;
            return (radius + labelOffset) * Math.cos(angle);
        })
        .attr("y", (d, i) => {
            const angle = i * angleSlice;
            return (radius + labelOffset) * Math.sin(angle);
        })
        .attr("text-anchor", (d, i) => {
            const angle = i * angleSlice;
            const angleDegrees = (angle * 180) / Math.PI;
            // Right side (0-90, 270-360): start, Left side (90-270): end
            return (angleDegrees > 90 && angleDegrees < 270) ? "end" : "start";
        })
        .attr("dominant-baseline", "middle")
        .attr("font-size", "12px")
        .attr("font-weight", "500")
        .attr("font-family", "Arial, sans-serif")
        .attr("fill", "#222")
        .text(d => d.station)
        .attr("transform", (d, i) => {
            const angle = i * angleSlice;
            const angleDegrees = (angle * 180) / Math.PI;
            const labelX = (radius + labelOffset) * Math.cos(angle);
            const labelY = (radius + labelOffset) * Math.sin(angle);
            
            // Rotate label to align with radial direction
            let rotation = angleDegrees;
            
            // Flip text if on left side (90° to 270°) to keep it readable
            if (angleDegrees > 90 && angleDegrees < 270) {
                rotation += 180;
            }
            
            return `rotate(${rotation}, ${labelX}, ${labelY})`;
        })
        .style("pointer-events", "all")
        .style("cursor", "pointer");

    console.log("Labels drawn successfully!");

    // Step 5: Create color scale for S-Bahn lines
    const lineColorScale = {
        "S1": "#FF0000",   // red
        "S2": "#00AA00",   // green
        "S3": "#800080",   // purple
        "S4": "#FFA500",   // orange
        "S5": "#FFFF00",   // yellow
        "S6": "#0000FF",   // blue
        "S60": "#20B2AA",  // teal
        "S62": "#808080"   // gray
    };

    console.log("Color scale created:", lineColorScale);

    // Step 6: Create a map for quick node lookup by station name
    const nodeMap = new Map(nodes.map(node => [node.station, node]));

    // Step 7: Draw links (lines) as curved paths with colors based on S-Bahn line
    // Create a line generator using curveCatmullRom for smooth, aesthetic curves
    const lineGenerator = d3.line()
        .curve(d3.curveCatmullRom.alpha(0.5));
    
    g.append("g")
        .attr("class", "links")
        .selectAll("path")
        .data(links)
        .enter()
        .append("path")
        .attr("d", d => {
            const sourceNode = nodeMap.get(d.source);
            const targetNode = nodeMap.get(d.target);
            
            if (!sourceNode || !targetNode) return "";
            
            const x1 = sourceNode.x;
            const y1 = sourceNode.y;
            const x2 = targetNode.x;
            const y2 = targetNode.y;
            
            // Create intermediate control points for smooth curve
            const midX = (x1 + x2) / 2;
            const midY = (y1 + y2) / 2;
            
            // Pull control point towards center for aesthetic bundling
            const controlScale = 0.25;
            const controlX = midX * (1 - controlScale);
            const controlY = midY * (1 - controlScale);
            
            // Use curveCatmullRom for smooth path through points
            const points = [
                [x1, y1],
                [controlX, controlY],
                [x2, y2]
            ];
            
            return lineGenerator(points);
        })
        .attr("fill", "none")
        .attr("stroke", d => lineColorScale[d.line] || "#999")
        .attr("stroke-opacity", 0.8)
        .attr("stroke-width", 2);

    console.log("Curved links drawn successfully!");

    // Step 8: Implement node hover interactions
    const nodeElements = g.selectAll(".nodes circle");
    const linkElements = g.selectAll(".links path");

    // Helper function to highlight links of a specific line
    function highlightLinksByLine(hoveredLine) {
        linkElements
            .attr("stroke-opacity", link => link.line === hoveredLine ? 0.95 : 0.1)
            .attr("stroke-width", link => link.line === hoveredLine ? 3.5 : 1);
    }

    // Helper function to get connected links for a node
    function getConnectedLinks(nodeStation) {
        return links.filter(link => 
            link.source === nodeStation || link.target === nodeStation
        );
    }

    // Helper function to get incoming and outgoing stations
    function getIncomingAndOutgoing(nodeStation) {
        const incoming = {};  // { line: [stations] }
        const outgoing = {};  // { line: [stations] }
        
        links.forEach(link => {
            if (link.target === nodeStation) {
                // Incoming to this station
                if (!incoming[link.line]) incoming[link.line] = [];
                if (!incoming[link.line].includes(link.source)) {
                    incoming[link.line].push(link.source);
                }
            }
            if (link.source === nodeStation) {
                // Outgoing from this station
                if (!outgoing[link.line]) outgoing[link.line] = [];
                if (!outgoing[link.line].includes(link.target)) {
                    outgoing[link.line].push(link.target);
                }
            }
        });
        
        return { incoming, outgoing };
    }

    // Helper function to highlight elements on hover
    function highlightNode(hoveredStation) {
        const connectedLinks = getConnectedLinks(hoveredStation);
        const connectedLinkSet = new Set(connectedLinks);

        // Highlight the hovered node - scale up the delay-based radius
        nodeElements
            .attr("stroke-width", d => d.station === hoveredStation ? 3 : 1.5)
            .attr("r", d => {
                if (d.station === hoveredStation) {
                    // Get the original delay-based radius and scale it up by 1.5
                    const delayValues = Object.values(d.delays).filter(v => v !== null && v !== undefined);
                    const avgDelay = delayValues.length > 0 ? delayValues.reduce((a, b) => a + b, 0) / delayValues.length : 0;
                    const baseRadius = radiusScale(avgDelay);
                    return baseRadius * 1.5;
                } else {
                    // Use the original delay-based radius
                    const delayValues = Object.values(d.delays).filter(v => v !== null && v !== undefined);
                    const avgDelay = delayValues.length > 0 ? delayValues.reduce((a, b) => a + b, 0) / delayValues.length : 0;
                    return radiusScale(avgDelay);
                }
            })
            .attr("opacity", d => d.station === hoveredStation ? 1 : 0.2);

        // Highlight connected links
        linkElements
            .attr("stroke-opacity", link => connectedLinkSet.has(link) ? 0.9 : 0.1)
            .attr("stroke-width", link => connectedLinkSet.has(link) ? 3 : 2);
    }

    // Helper function to reset all elements
    function resetHighlight() {
        nodeElements
            .attr("stroke-width", 1.5)
            .attr("r", d => {
                // Restore the original delay-based radius
                const delayValues = Object.values(d.delays).filter(v => v !== null && v !== undefined);
                const avgDelay = delayValues.length > 0 ? delayValues.reduce((a, b) => a + b, 0) / delayValues.length : 0;
                return radiusScale(avgDelay);
            })
            .attr("opacity", 1);

        linkElements
            .attr("stroke-opacity", 0.8)
            .attr("stroke-width", 2);
    }

    // Add hover event listeners to nodes
    nodeElements
        .on("mouseenter", function(event, d) {
            highlightNode(d.station);
            
            // Show detail panel instead of tooltip
            showDetailPanel(d);
        })
        .on("mouseleave", function() {
            resetHighlight();
            
            // Hide detail panel on leave
            document.getElementById("detail-panel").style.display = "none";
        })
        .style("cursor", "pointer");

    console.log("Node hover interactions added!");

    // Add hover event listeners to links
    linkElements
        .on("mouseenter", function(event, d) {
            const hoveredLine = d.line;
            
            // Highlight all links with this line
            highlightLinksByLine(hoveredLine);
            
            // Highlight nodes that have this line
            nodeElements
                .attr("opacity", node => node.lines.includes(hoveredLine) ? 1 : 0.15)
                .attr("stroke-width", node => node.lines.includes(hoveredLine) ? 2 : 1);
        })
        .on("mouseleave", function() {
            resetHighlight();
        })
        .style("cursor", "pointer");

    console.log("Link hover interactions added!");

    // Add hover event listeners to labels as well
    const labelElements = g.selectAll(".labels text");
    labelElements
        .on("mouseenter", function(event, d) {
            highlightNode(d.station);
            
            // Show detail panel instead of tooltip
            showDetailPanel(d);
        })
        .on("mouseleave", function() {
            resetHighlight();
            
            // Hide detail panel on leave
            document.getElementById("detail-panel").style.display = "none";
        })
        .style("cursor", "pointer");

    console.log("Label hover interactions added!");

    // Function to show detail panel
    function showDetailPanel(station) {
        const linesText = station.lines.join(", ");
        const { incoming, outgoing } = getIncomingAndOutgoing(station.station);
        
        // Build incoming stations text
        let incomingText = "";
        if (Object.keys(incoming).length > 0) {
            incomingText = "<strong>Incoming from (by line):</strong><br>";
            for (const [line, stations] of Object.entries(incoming)) {
                incomingText += `<strong>${line}:</strong> ${stations.join(", ")}<br>`;
            }
        }
        
        // Build delays text
        let delaysText = "";
        if (station.delays && Object.keys(station.delays).length > 0) {
            delaysText = "<strong>Average Delays:</strong><br>";
            for (const [line, delay] of Object.entries(station.delays)) {
                delaysText += `<strong>${line}:</strong> ${delay}m<br>`;
            }
        }
        
        // Update detail panel content
        const detailPanel = document.getElementById("detail-panel");
        const detailContent = document.getElementById("detail-content");
        
        detailContent.innerHTML = `
            <h2 style="margin: 0 0 15px 0; color: #333;">${station.station}</h2>
            <div style="font-size: 13px; line-height: 1.6; color: #555;">
                <p><strong>Lines:</strong> ${linesText}</p>
                <p><strong>Total Trains:</strong> ${station.sum_trains}</p>
                ${incomingText ? `<p>${incomingText}</p>` : ""}
                ${delaysText ? `<p>${delaysText}</p>` : ""}
            </div>
        `;
        
        detailPanel.style.display = "block";
    }

    // Add click event listeners to nodes
    nodeElements
        .on("click", function(event, d) {
            event.stopPropagation();
            showDetailPanel(d);
        })
        .style("cursor", "pointer");

    // Add click event listeners to labels as well
    labelElements
        .on("click", function(event, d) {
            event.stopPropagation();
            showDetailPanel(d);
        })
        .style("cursor", "pointer");

    // Close detail panel when clicking anywhere outside of it
    document.addEventListener("click", function(event) {
        const detailPanel = document.getElementById("detail-panel");
        const detailContent = document.getElementById("detail-content");
        
        // Check if click is outside the detail panel
        if (detailPanel && detailPanel.style.display === "block") {
            // If click is not on the detail panel content, close it
            if (!detailContent.contains(event.target) && event.target.id !== "detail-panel") {
                detailPanel.style.display = "none";
            }
        }
    });

    console.log("Click interactions added!");
    const legendData = Object.entries(lineColorScale).map(([line, color]) => ({
        line,
        color
    }));

    const legendGroup = g.append("g")
        .attr("class", "legend")
        .attr("transform", `translate(${-width / 2 + 20}, ${-height / 2 + 20})`);

    // Add border box around legend
    const boxPadding = 12;
    const boxHeight = 30 + (Object.keys(lineColorScale).length * 20);
    const boxWidth = 130;
    
    legendGroup.insert("rect", ":first-child")
        .attr("x", -boxPadding)
        .attr("y", -boxPadding - 5)
        .attr("width", boxWidth)
        .attr("height", boxHeight)
        .attr("rx", 6)
        .attr("ry", 6)
        .attr("fill", "#fafafa")
        .attr("stroke", "#ccc")
        .attr("stroke-width", 1)
        .attr("opacity", 0.98)
        .attr("filter", "drop-shadow(0px 2px 4px rgba(0,0,0,0.1))");

    legendGroup.append("text")
        .attr("x", 0)
        .attr("y", 0)
        .attr("font-size", "14px")
        .attr("font-weight", "bold")
        .attr("fill", "#333")
        .text("S-Bahn Lines");

    const legendItems = legendGroup.append("g")
        .selectAll("g")
        .data(legendData)
        .enter()
        .append("g")
        .attr("class", "legend-item")
        .attr("transform", (d, i) => `translate(0, ${25 + i * 20})`)
        .style("cursor", "pointer");

    // Legend circles
    legendItems.append("circle")
        .attr("cx", 8)
        .attr("cy", 0)
        .attr("r", 5)
        .attr("fill", d => d.color);

    // Legend labels
    legendItems.append("text")
        .attr("x", 20)
        .attr("y", 5)
        .attr("font-size", "12px")
        .attr("fill", "#333")
        .text(d => d.line);

    // Legend hover interactions
    legendItems
        .on("mouseenter", function(event, d) {
            const hoveredLine = d.line;

            // Highlight links with this line
            linkElements
                .attr("stroke-opacity", link => link.line === hoveredLine ? 0.95 : 0.1)
                .attr("stroke-width", link => link.line === hoveredLine ? 3.5 : 1);

            // Highlight nodes that have this line
            nodeElements
                .attr("opacity", node => node.lines.includes(hoveredLine) ? 1 : 0.15)
                .attr("stroke-width", node => node.lines.includes(hoveredLine) ? 2 : 1)
                .attr("r", node => node.lines.includes(hoveredLine) ? 6 : 5);

            // Highlight labels that have this line
            labelElements
                .attr("opacity", label => label.lines.includes(hoveredLine) ? 1 : 0.15)
                .attr("font-weight", label => label.lines.includes(hoveredLine) ? "bold" : "500")
                .attr("font-size", label => label.lines.includes(hoveredLine) ? "13px" : "12px");

            // Highlight the legend item
            d3.select(this)
                .select("circle")
                .attr("r", 7)
                .attr("stroke-width", 2)
                .attr("stroke", "black");
        })
        .on("mouseleave", function() {
            // Reset all elements
            resetHighlight();

            // Reset labels
            labelElements
                .attr("opacity", 1)
                .attr("font-weight", "500")
                .attr("font-size", "12px");

            // Reset legend item
            d3.select(this)
                .select("circle")
                .attr("r", 5)
                .attr("stroke-width", 0);
        });

    console.log("Legend added with interactive hover!");
}
