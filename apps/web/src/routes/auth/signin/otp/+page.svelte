<script lang="ts">
	import OtpForm from './otp-form.svelte';

	let { data } = $props();
</script>

<OtpForm form={data.form} />
