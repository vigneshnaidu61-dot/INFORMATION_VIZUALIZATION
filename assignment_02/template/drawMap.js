// drawMap.js

function drawMap(weatherData, europe) {

    const height = 850;
    const width = 1925;

    let transform = d3.zoomIdentity;
    const margin = { top: 10, bottom: 80, left: 10, right: 10 };

    let currentYear = 2000;

    // Build city index for search
    const cityIndex = {};
    weatherData.forEach(d => {
        const key = d["Station city"].toLowerCase();
        if (!cityIndex[key]) {
            cityIndex[key] = [];
        }
        cityIndex[key].push({
            name: d["Station city"],
            lat: +d["Latitude"],
            lon: +d["Longitude"],
            country: d["Station country"]
        });
    });

    const absolute_max = d3.max(weatherData, d => Math.abs(d["Temperature mean"]));
    const cityColorScale = d3.scaleDiverging(t => d3.interpolateRdBu(1 - t))
        .domain([-absolute_max, 0, absolute_max]);

    const geoProjection = d3.geoMercator().fitExtent(
        [
            [margin.left, margin.top],
            [width - margin.right, height - margin.bottom]
        ],
        europe
    );

    const path = d3.geoPath(geoProjection);

    // ================== SVG & LAYERS ==================

    const svg = d3.select("main")
        .append("svg")
        .attr("width", width)
        .attr("height", height);

    svg.append("rect")
        .attr("width", width)
        .attr("height", height)
        .attr("fill", "#8ab4f8");

    // ===================== FIXED TEMP LEGEND (DOT STYLE) =====================

    const legend = svg.append("g")
        .attr("id", "temp-dot-legend")
        .attr("transform", `translate(${width / 2 + 320}, 100)`);

    // Legend background
    legend.append("rect")
        .attr("width", 160)
        .attr("height", 140)
        .attr("rx", 15)
        .attr("ry", 15)
        .attr("fill", "rgba(255,255,255,0.15)")
        .attr("stroke", "rgba(255,255,255,0.45)")
        .attr("stroke-width", 1);

    // Title
    legend.append("text")
        .attr("x", 80)
        .attr("y", 20)
        .attr("text-anchor", "middle")
        .attr("fill", "white")
        .attr("font-size", "14px")
        .attr("font-weight", "600")
        .text("Temperature");

    // Dot legend categories
    const dotData = [
        { label: "Cold",    rel: 1.00 },  // deep blue
        { label: "Cool",    rel: 0.75 },  // light blue
        { label: "Neutral", rel: 0.50 },  // white
        { label: "Warm",    rel: 0.25 },  // light red
        { label: "Hot",     rel: 0.00 },  // deep red
    ];

    // Group
    const dotGroup = legend.append("g")
        .attr("transform", "translate(12, 32)");

    const row = dotGroup.selectAll("g")
        .data(dotData)
        .enter()
        .append("g")
        .attr("transform", (d, i) => `translate(0, ${i * 20})`);

    // Colored dot
    row.append("circle")
        .attr("cx", 7)
        .attr("cy", 7)
        .attr("r", 5)
        .attr("fill", d => d3.interpolateRdBu(d.rel))
        .attr("stroke", "rgba(0,0,0,0.3)")
        .attr("stroke-width", 0.5);

    // Label
    row.append("text")
        .attr("x", 20)
        .attr("y", 10)
        .attr("fill", "white")
        .attr("font-size", "11px")
        .attr("font-weight", "500")
        .text(d => d.label);

    const mapLayer   = svg.append("g").attr("id", "mapLayer");
    const glyphLayer = svg.append("g").attr("id", "glyphLayer");
    const labelLayer = svg.append("g").attr("id", "labelLayer");

    // ================== LEGEND (Fixed, not affected by zoom) ==================
    
    // Add gradient definition
    const defs = svg.append("defs");
    const tempGradient = defs.append("linearGradient")
        .attr("id", "tempGradient")
        .attr("x1", "0%")
        .attr("x2", "100%");
    
    tempGradient.append("stop").attr("offset", "0%").attr("stop-color", "#1f77b4");
    tempGradient.append("stop").attr("offset", "50%").attr("stop-color", "#ffffff");
    tempGradient.append("stop").attr("offset", "100%").attr("stop-color", "#d62728");

    // Add blur filter for glass effect
    const filter = defs.append("filter")
        .attr("id", "glassMorphism");
    filter.append("feGaussianBlur")
        .attr("in", "SourceGraphic")
        .attr("stdDeviation", "3");

    // Add glow filter for temperature effect
    const glowFilter = defs.append("filter")
        .attr("id", "tempGlow")
        .attr("x", "-50%")
        .attr("y", "-50%")
        .attr("width", "200%")
        .attr("height", "200%");
    glowFilter.append("feGaussianBlur")
        .attr("stdDeviation", "15")
        .attr("result", "coloredBlur");

    // COUNTRY SHAPES
    mapLayer.append("path")
        .attr("id", "land")
        .attr("d", path(europe))
        .attr("fill", "#a8dab5")
        .attr("stroke", "#8db697")
        .attr("stroke-width", 0.5);

    const countryShapes = mapLayer.append("g")
        .selectAll("path")
        .data(europe.features)
        .enter()
        .append("path")
        .attr("d", path)
        .attr("stroke", "#222")
        .attr("stroke-width", 0.4);

    // Build country index for search
    const countryIndex = {};
    europe.features.forEach(f => {
        countryIndex[f.properties.NAME.toLowerCase()] = f;
        countryIndex[f.properties.ISO3.toLowerCase()] = f;
    });

    // Country search highlight function
    function highlightCountry(name) {
        if (!name || name.trim() === "") return;

        const key = name.toLowerCase().trim();
        const country = countryIndex[key];
        if (!country) {
            alert("Country not found");
            return;
        }

        // Select the shape
        const iso3 = country.properties.ISO3;
        const shape = countryShapes.filter(d => d.properties.ISO3 === iso3);

        // Apply highlight
        shape
            .transition()
            .duration(200)
            .attr("stroke", "yellow")
            .attr("stroke-width", 3);

        // Remove highlight after 2 secs
        setTimeout(() => {
            shape
                .transition()
                .duration(300)
                .attr("stroke", "#222")
                .attr("stroke-width", 0.4);
        }, 2000);
    }

    // City search highlight function
    // Fly to city animation
    function flyToCity(city) {
        const [x, y] = geoProjection([city.lon, city.lat]);
        const k = 4; // zoom level
        const tx = width / 2 - x * k;
        const ty = height / 2 - y * k;

        svg.transition()
            .duration(800)
            .call(
                zoom.transform,
                d3.zoomIdentity.translate(tx, ty).scale(k)
            );
    }

    function highlightCity(name) {
        const key = name.toLowerCase();
        if (!cityIndex[key]) {
            alert("City not found");
            return;
        }

        const city = cityIndex[key][0]; // first match

        // Find matching glyph - note we need to wait for glyphs to exist
        setTimeout(() => {
            const glyph = cityGlyphGroup.selectAll("g.glyph")
                .filter(d => d.name.toLowerCase() === key);

            if (glyph.empty()) {
                alert("City not visible on current year/map");
                return;
            }

            // Fly to city
            flyToCity(city);

            // Animate glyph highlight - make it bigger
            glyph.select("text.glyph-icon")
                .transition()
                .duration(200)
                .attr("font-size", "36px");

            // Show tooltip with city data
            const [x, y] = geoProjection([city.lon, city.lat]);
            const [sx, sy] = transform.apply([x, y]);
            showTooltip({ pageX: sx, pageY: sy }, glyph.datum());

            // Undo highlight after 2 sec
            setTimeout(() => {
                glyph.select("text.glyph-icon")
                    .transition()
                    .duration(200)
                    .attr("font-size", "28px");

                hideTooltip();
            }, 2000);
        }, 100);
    }

    // Attach search button and keyboard events
    document.getElementById("searchBtn").onclick = () => {
        const q = document.getElementById("countrySearch").value;

        // Check country first
        if (countryIndex[q.toLowerCase()]) {
            highlightCountry(q);
        }
        // Then check city
        else if (cityIndex[q.toLowerCase()]) {
            highlightCity(q);
        }
        else {
            alert("Country or city not found");
        }
    };

    document.getElementById("countrySearch").addEventListener("keydown", e => {
        if (e.key === "Enter") {
            document.getElementById("searchBtn").click();
        }
    });

    // COUNTRY LABELS
    const countryLabelGroup = labelLayer.append("g")
        .attr("id", "country-labels");

    const countryLabels = countryLabelGroup.selectAll("text")
        .data(europe.features)
        .enter()
        .append("text")
        .attr("class", "country-label")
        .attr("text-anchor", "middle")
        .attr("font-size", "14px")
        .attr("font-weight", "600")
        .attr("opacity", 0.8)
        .style("text-shadow", "1px 1px 3px rgba(0,0,0,0.45)")
        .text(d => d.properties.ISO3)
        .attr("transform", d => {
            const [x, y] = path.centroid(d);
            return `translate(${x},${y})`;
        })
        .on("mouseover", function(event, d) {
            d3.select("#tooltip")
                .style("display", "block")
                .html("<strong>" + d.properties.NAME + "</strong>");
        })
        .on("mousemove", function(event) {
            d3.select("#tooltip")
                .style("left", (event.pageX + 10) + "px")
                .style("top", (event.pageY - 20) + "px");
        })
        .on("mouseout", function() {
            d3.select("#tooltip").style("display", "none");
        });

    // CITY GLYPH GROUP
    const cityGlyphGroup = glyphLayer.append("g")
        .attr("id", "cities");

    // CITY LABEL GROUP — SEPARATE LAYER
    const cityLabelGroup = labelLayer.append("g")
        .attr("id", "city-labels");


    // ================ ZOOM ================
    const zoom = d3.zoom()
        .scaleExtent([0.5, 8])
        .on("zoom", zoomed);

    svg.call(zoom);

    function zoomed(event) {
        transform = event.transform;

        mapLayer.attr(
            "transform",
            `translate(${transform.x},${transform.y}) scale(${transform.k})`
        );

        updateGlyphAndLabelPositions();
    }

    // ================== DATA PREP ==================

    function interpolateValue(yearData, target, field) {
        const years = Object.keys(yearData)
            .map(Number)
            .filter(y => {
                const v = yearData[y][field];
                return v !== "" && v !== undefined && !isNaN(parseFloat(v));
            })
            .sort((a, b) => a - b);

        if (years.length === 0) return null;
        if (years.length === 1) return yearData[years[0]][field];

        let low = null, high = null;
        years.forEach(y => {
            if (y < target) low = y;
            if (y > target && high === null) high = y;
        });

        if (low !== null && high !== null) {
            const lv = parseFloat(yearData[low][field]);
            const hv = parseFloat(yearData[high][field]);
            const w = (target - low) / (high - low);
            return lv + (hv - lv) * w;
        }

        return low === null ? yearData[high][field] : yearData[low][field];
    }

    function getCityData(year) {
        const cityYearData = {};

        weatherData.forEach(d => {
            const city = d["Station city"];
            if (!cityYearData[city]) {
                cityYearData[city] = {
                    name: city,
                    country: d["Station country"],
                    latitude: +d["Latitude"],
                    longitude: +d["Longitude"],
                    years: {}
                };
            }
            cityYearData[city].years[d.Year] = {
                temperature: d["Temperature mean"],
                sunshine: d["Sunshine dur. (h)"],
                precipitation: d["Precipitation total (mm)"]
            };
        });

        const list = [];
        Object.keys(cityYearData).forEach(city => {
            const info = cityYearData[city];
            const yd = info.years[year] || {};

            let temp = yd.temperature;
            let sun  = yd.sunshine;
            let prec = yd.precipitation;

            let interpolated = false;

            if (temp === "" || temp === undefined) {
                temp = interpolateValue(info.years, year, "temperature");
                interpolated = true;
            }
            if (sun === "" || sun === undefined) {
                sun = interpolateValue(info.years, year, "sunshine");
            }
            if (prec === "" || prec === undefined) {
                prec = interpolateValue(info.years, year, "precipitation");
            }

            list.push({
                name: city,
                country: info.country,
                latitude: info.latitude,
                longitude: info.longitude,
                temperature: +temp,
                sunshine: +sun,
                precipitation: +prec,
                isInterpolated: interpolated
            });
        });

        return list;
    }

    function computeCountryTemperature(year) {
        const cities = getCityData(year);
        const map = {};

        cities.forEach(c => {
            if (!map[c.country]) map[c.country] = { sum: 0, count: 0 };
            map[c.country].sum += c.temperature;
            map[c.country].count += 1;
        });

        const out = {};
        Object.keys(map).forEach(k => {
            out[k] = map[k].sum / map[k].count;
        });

        return out;
    }

    function getWeatherSymbol(sun) {
        if (sun > 2200) return "☀️";
        if (sun >= 1200) return "🌥️";
        return "☁️";
    }


    // ================== UPDATE ==================

    function updateVisualization(year) {

        d3.select("#yearLabel").text(year);

        let cities = getCityData(year);

        const excluded = ["Madeira", "Azores", "Funchal", "Santa Maria", "Canary", "Faroe", "Iceland", "Jan Mayen", "Svalbard"];

        cities = cities.filter(d => {
            if (excluded.some(x => d.name.includes(x))) return false;
            if (d.longitude < -10 || d.longitude > 40 || d.latitude < 35 || d.latitude > 71) return false;
            return true;
        });

        // COUNTRY COLORING
        const tempMap = computeCountryTemperature(year);
        const vals = Object.values(tempMap).filter(v => !isNaN(v));

        if (vals.length > 0) {
            const s = d3.scaleSequential()
                .domain([d3.max(vals), d3.min(vals)])
                .interpolator(d3.interpolateRdBu);

            countryShapes.attr("fill", d => {
                const t = tempMap[d.properties.ISO3];
                return t !== undefined ? s(t) : "#e0e0e0";
            });
        }

        // Hide country labels if no temperature data
        countryLabelGroup.selectAll("text.country-label")
            .style("display", d => {
                const iso3 = d.properties.ISO3;
                const hasData = tempMap[iso3] !== undefined && !isNaN(tempMap[iso3]);
                return hasData ? "block" : "none";
            });

        // ================= CITY GLYPHS =================

        cityGlyphGroup.selectAll("g.glyph").remove();
        const glyphs = cityGlyphGroup.selectAll("g.glyph")
            .data(cities, d => d.name)
            .enter()
            .append("g")
            .attr("class", "glyph");

        glyphs.append("text")
            .attr("class", "glyph-icon")
            .attr("font-size", "28px")
            .attr("text-anchor", "middle")
            .attr("dominant-baseline", "middle")
            .text(d => getWeatherSymbol(d.sunshine));

        // Add hover events to glyphs
        glyphs
            .on("mouseover", function (event, d) {
                showTooltip(event, d);
            })
            .on("mousemove", moveTooltip)
            .on("mouseout", hideTooltip);

        // ================= CITY LABELS =================

        cityLabelGroup.selectAll("text.city-label").remove();

        cityLabelGroup.selectAll("text.city-label")
            .data(cities, d => d.name)
            .enter()
            .append("text")
            .attr("class", "city-label")
            .attr("text-anchor", "middle")
            .attr("font-size", "18px")
            .text(d => d.name);

        updateGlyphAndLabelPositions();
    }

    // ============= POSITION UPDATER =============

    function updateGlyphAndLabelPositions() {

        // Fixed-size glyph icons
        cityGlyphGroup.selectAll("g.glyph")
            .each(function (d) {
                const [x, y] = geoProjection([d.longitude, d.latitude]);
                const [sx, sy] = transform.apply([x, y]);
                d3.select(this).attr("transform", `translate(${sx},${sy})`);
            })
            .style("opacity", 1);

        // Country labels
        countryLabelGroup.selectAll("text.country-label")
            .each(function (d) {
                const [x, y] = path.centroid(d);
                const [sx, sy] = transform.apply([x, y]);
                d3.select(this).attr("transform", `translate(${sx},${sy})`);
            })
            .style("opacity", transform.k < 3 ? 0.8 : 0);

        // City labels
        cityLabelGroup.selectAll("text.city-label")
            .each(function (d) {
                const [x, y] = geoProjection([d.longitude, d.latitude]);
                const [sx, sy] = transform.apply([x, y]);
                d3.select(this).attr("transform", `translate(${sx},${sy - 25})`);
            })
            .style("display", transform.k >= 3 ? "block" : "none");
    }


    // ================= TOOLTIP =================

    function showTooltip(event, d) {
        d3.select("#tooltip")
            .style("display", "block")
            .html(
                `<strong>${d.name}</strong><br/>
                 Temperature: ${d.temperature.toFixed(2)}°C${d.isInterpolated ? " (interpolated)" : ""}<br/>
                 Sunshine: ${d.sunshine.toFixed(0)} h<br/>
                 Precipitation: ${d.precipitation.toFixed(0)} mm`
            );
        moveTooltip(event);
    }

    function moveTooltip(event) {
        d3.select("#tooltip")
            .style("left", (event.pageX + 12) + "px")
            .style("top", (event.pageY - 20) + "px");
    }

    function hideTooltip() {
        d3.select("#tooltip").style("display", "none");
    }


    d3.select("#yearSlider").on("input", function () {
        updateVisualization(+this.value);
    });

    updateVisualization(2000);
}
