import { createContext } from 'svelte';
import type { Auth } from '#lib/server/auth';
import type { OAuthClient } from '@better-auth/oauth-provider';
import type { Organization } from 'better-auth/plugins/organization';

type Getter<T> = () => T;

export type UserStateProps = {
	user: Getter<Auth['$Infer']['Session']['user']>;
	session: Getter<Auth['$Infer']['Session']['session']>;
	organizations: Getter<Organization[] | null>;
	oauthClients: Getter<OAuthClient[] | null>;
};

class UserState {
	readonly props: UserStateProps;
	user: Auth['$Infer']['Session']['user'] = $derived.by(() => this.props.user());
	session: Auth['$Infer']['Session']['session'] = $derived.by(() => this.props.session());
	organizations: Organization[] | null = $derived.by(() => this.props.organizations());
	oauthClients: OAuthClient[] | null = $derived.by(() => this.props.oauthClients());

	constructor(props: UserStateProps) {
		this.props = props;
	}
}

export const [getUserState, setUserState, hasUserState] = createContext<UserState>();

export function createUserState(props: UserStateProps): UserState {
	return setUserState(new UserState(props));
}

/**
 * Retrieves the `UserState` instance from the context. This is a class instance,
 * so you cannot destructure it.
 * @returns The `UserState` instance.
 */
export function useUserState(): UserState {
	return getUserState();
}
