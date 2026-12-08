<template>
	<div class="greeting" :title="title" @click="onClick">
		{{ message }}
	</div>
</template>

<script setup lang="ts">
import { ref } from 'vue';

const message = ref<string>('Hello, notes!');
const title = 'greeting';

function onClick(): void {
	console.log(message.value);
}
</script>

<style scoped>
.greeting {
	color: var(--foreground);
	font-weight: bold;
}
</style>
