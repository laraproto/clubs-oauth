import type {
	RequestHeadersHandlerPluginContext,
	ResponseHeadersHandlerPluginContext
} from '@orpc/server/plugins';
import { os } from '@orpc/server';

interface ServerContext
	extends RequestHeadersHandlerPluginContext, ResponseHeadersHandlerPluginContext {}

export const base = os.$context<ServerContext>();
