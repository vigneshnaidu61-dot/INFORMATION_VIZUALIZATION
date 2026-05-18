<script>
  import { run } from "svelte/legacy";

  import * as d3 from "d3";
  import ColorSwatches from "./ColorSwatches.svelte";

  // let's make it full width, but not wider than 900px
  // export let width = 900;
  /** @type {{data: any, width?: any, height?: number, marginTop?: number, marginRight?: number, marginBottom?: number, marginLeft?: number}} */
  let {
    data,
    width = Math.min(window.innerWidth - 80, 900),
    height = 900,
    marginTop = 20,
    marginRight = 20,
    marginBottom = 40,
    marginLeft = 20,
  } = $props();

  let svg = $state();
  let xAxis = $state();
  let yAxis = $state();

  let x = $derived(
    d3.scaleLinear(d3.extent([0, 1]), [marginLeft, width - marginRight]),
  );
  let y = $derived(
    d3.scaleLinear(d3.extent([0, 1]), [height - marginBottom, marginTop]),
  );

  run(() => {
    d3.select(xAxis)
      .attr("transform", `translate(0,${height - marginBottom})`)
      .call(d3.axisBottom(x));
  });
  run(() => {
    d3.select(yAxis)
      .attr("transform", `translate(${marginLeft},0)`)
      .call(d3.axisLeft(y));
  });
</script>

<svg {width} {height} bind:this={svg}>
  <g fill="white" stroke="currentColor" stroke-width="1.5">
    {#each data as d, i}
      <circle key={i} cx={x(d[0])} cy={y(d[1])} r="4" fill="#ffffff11">
      </circle>
    {/each}
  </g>
  <!-- axes -->
  <g bind:this={xAxis}></g>
  <g bind:this={yAxis}></g>
  <g></g>
</svg>

<style>
  circle {
    cursor: crosshair;
  }
  main {
    position: relative;
    width: 100vw;
    height: calc(100vh - 6.5em); /* 6.5em is roughly the height of the navbar */
  }
</style>
