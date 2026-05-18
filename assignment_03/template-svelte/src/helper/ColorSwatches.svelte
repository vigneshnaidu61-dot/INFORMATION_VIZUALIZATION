<script>
    /** @type {{colorMap?: any}} */
    let { colorMap = new Map() } = $props();
</script>

<div class="legend">
    {#each colorMap.entries() as [type, color]}
        <div style="background: {color}" class="legendBox"></div>
        <span>{type}</span>
    {/each}
</div>

<style>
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
