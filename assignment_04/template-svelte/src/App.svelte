<script>
  import { onMount } from 'svelte';
  import Scatterplot from './lib/Scatterplot.svelte';

  export let name = 'Your Name';
  export let assignment_number = 4;

  let data = null;

  const loadData = async () => {
    const d = await fetch('http://localhost:8080/api/v1/get_data');
    data = await d.json();
    console.log(data);
  };

  onMount(loadData);
</script>

<nav>
  <img src="/favicon.png" alt="logo" id="logo" />
  <span>
    <b>PCIV</b> Assignment: {assignment_number}
  </span>
  <span class="divider"></span>
  <span>{name}</span>
</nav>
<main>
  {#if data !== null}
    <Scatterplot {data} />
  {:else}
    <p>loading...</p>
  {/if}
</main>
