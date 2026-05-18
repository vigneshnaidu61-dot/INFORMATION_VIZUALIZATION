<script>
    import { onMount, onDestroy } from "svelte";
    import * as d3 from "d3";
  
    // Data format: [{ x: number, y: number }, ...]
    export let data = [];
  
    let container;
    let svg;
    let resizeObserver;

    // Declare the chart dimensions and margins.
    // const width = 800
    // let's make it full width, but not wider than 900px
    const width = Math.min(window.innerWidth - 50, 900)
    const height = 900
    const margin = { top: 20, right: 20, bottom: 50, left: 40 };
  
    onMount(() => {
      draw();
      resizeObserver = new ResizeObserver(() => draw());
      resizeObserver.observe(container);
    });
  
    onDestroy(() => {
      if (resizeObserver) resizeObserver.disconnect();
    });

    const colorMap = new Map([
      ['Iris-setosa', 'green'],
      ['Iris-versicolor', 'orange'],
      ['Iris-virginica', 'purple'],
    ])
  
    function draw() {
      if (svg) svg.remove();
  
      const rect = container.getBoundingClientRect();
      const w = width;
      const h = height;
  
      const innerWidth = w - margin.left - margin.right;
      const innerHeight = h - margin.top - margin.bottom;
  
      svg = d3
        .select(container)
        .append("svg")
        .attr("width", w)
        .attr("height", h);
  
      const g = svg.append("g")
        .attr("transform", `translate(${margin.left},${margin.top})`);
  
      const x = d3.scaleLinear()
        .domain(d3.extent(data, d => d.petallength))
        .range([0, innerWidth]);
  
      const y = d3.scaleLinear()
        .domain(d3.extent(data, d => d.petalwidth))
        .range([innerHeight, 0]);
  
      g.append("g")
        .attr("transform", `translate(0,${innerHeight})`)
        .call(d3.axisBottom(x));
  
      g.append("g")
        .call(d3.axisLeft(y));
  
      g.append("g")
        .selectAll("circle")
        .data(data)
        .join("circle")
        .attr("cx", d => x(d.petallength))
        .attr("cy", d => y(d.petalwidth))
        .attr("r", 4)
        .attr("fill", "#ffffff11")
        .attr("stroke", d => colorMap.get(d.name))
        .style("cursor", "crosshair")
        .on("mousedown", console.log)
        // we append a <title> that will give us a tooltip
        .append("title")
        .text(d => `${d.name}`);

        // axis labels
      svg.append("text")
        .text("petal length")
        .attr("x", 0)
        .attr("y", 15)

      svg.append("text")
        .text("petal width")
        // make x prescribe the end of the text
        .attr("text-anchor", "end")
        .attr("x", width)
        .attr("y", height - 15)
    }
    
  </script>
  
  <style>
    .plot-container {
      width: 100%;
      text-align: left;
    }
    /* legend */
    div.legend {
        margin: 10px;
        display: flex;
        align-items: center;
        justify-items: center;
    }

    div.legendBox {
        margin: 0 5px 0 20px;
        display: inline-block;
        width: 16px;
        height: 16px;
        border-radius: 4px;
    }

    circle {
        cursor: crosshair;
    }

  </style>
  
  <!-- color legend -->
  <div class="legend">
    {#each [...colorMap] as [label, color]}
      <div class="legendItem">
        <div class="legendBox" style="background:{color}"></div>
        <span>{label}</span>
      </div>
    {/each}
  </div>

  <div class="plot-container" bind:this={container}></div>  