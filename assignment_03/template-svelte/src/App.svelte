<script>
  import { onMount } from "svelte";
  import * as d3 from "d3";
  import Scatterplot from "./helper/Scatterplot.svelte";

  export let name;
  export let assignment_number;

  let data = null;

  let getData = async () => {
    data = await d3.csv("VVStrainrides.csv");
  };

  onMount(getData);
</script>

<main>
  <nav>
    <img src="/favicon.png" alt="logo" id="logo" />
    <span>
      <b>PCIV</b> Assignment: {assignment_number}
    </span>
    <span class="divider"></span>
    <span>{name}</span>
  </nav>
  <div>
    {#if data !== null}
      <div>
        <p>Data loaded: {data?.length}</p>
        <img src="vvsNetz.jpg" alt="VVS Network" />
      </div>
    {:else}
      <p>loading...</p>
    {/if}
  </div>
</main>
