<script lang="ts">
	import LoginForm from './login-form.svelte';

	let { data } = $props();
</script>

<LoginForm form={data.form} />
