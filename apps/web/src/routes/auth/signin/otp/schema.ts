import { z } from 'zod';

export const otpFormSchema = z.object({
	otp: z.string().min(6).max(6).regex(/^\d+$/, { message: 'OTP must be a 6-digit number.' })
});

export type OtpFormSchema = typeof otpFormSchema;
