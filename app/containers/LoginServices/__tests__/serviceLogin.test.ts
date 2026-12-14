import * as WebBrowser from 'expo-web-browser';

import { Platform } from 'react-native';

import { onPressGoogle, onPressLoginOnWeb } from '../serviceLogin';
import { store } from '~/lib/store/auxStore';

jest.mock('expo-web-browser', () => ({
	openAuthSessionAsync: jest.fn(() => Promise.resolve({ type: 'dismiss' }))
}));

jest.mock('~/lib/store/auxStore', () => ({
	store: { dispatch: jest.fn() }
}));

jest.mock('~/lib/services/connect', () => ({
	loginOAuthOrSso: jest.fn()
}));

const service = {
	_id: 'google',
	name: 'google',
	service: 'google',
	authType: 'oauth',
	buttonColor: '#fff',
	buttonLabelColor: '#000',
	clientConfig: { provider: 'google' },
	serverURL: '',
	authorizePath: '',
	clientId: 'client-id',
	scope: ''
} as const;

describe('onPressGoogle', () => {
	it('opens the Google OAuth URL with prompt=select_account', () => {
		onPressGoogle({ service, server: 'https://mpbila.qa.rocket.chat' });

		const url = (WebBrowser.openAuthSessionAsync as jest.Mock).mock.calls[0][0];
		expect(url).toContain('accounts.google.com/o/oauth2/auth');
		expect(url).toContain('prompt=select_account');
	});
});

describe('onPressLoginOnWeb', () => {
	const server = 'https://chat.example.com';
	const deepLink = `rocketchat://auth?host=${server}&token=resume-token&userId=user-id`;
	const originalOS = Platform.OS;

	beforeEach(() => {
		jest.clearAllMocks();
	});

	afterEach(() => {
		Platform.OS = originalOS;
	});

	it('opens the web login in an auth session that waits for the rocketchat://auth redirect', async () => {
		await onPressLoginOnWeb(server);

		expect(WebBrowser.openAuthSessionAsync).toHaveBeenCalledWith(`${server}/home?loginClient=mobile`, 'rocketchat://auth');
	});

	it('on iOS logs in with the token the session returned, without the consent prompt', async () => {
		Platform.OS = 'ios';
		(WebBrowser.openAuthSessionAsync as jest.Mock).mockResolvedValueOnce({ type: 'success', url: deepLink });

		await onPressLoginOnWeb(server);

		expect(store.dispatch).toHaveBeenCalledWith(
			expect.objectContaining({
				params: expect.objectContaining({ host: server, token: 'resume-token', userId: 'user-id' }),
				skipLoginConsent: true
			})
		);
	});

	it('on Android leaves the redirect to the app deep link listener', async () => {
		Platform.OS = 'android';
		(WebBrowser.openAuthSessionAsync as jest.Mock).mockResolvedValueOnce({ type: 'success', url: deepLink });

		await onPressLoginOnWeb(server);

		expect(store.dispatch).not.toHaveBeenCalled();
	});

	it('does nothing when the user closes the session', async () => {
		Platform.OS = 'ios';
		(WebBrowser.openAuthSessionAsync as jest.Mock).mockResolvedValueOnce({ type: 'cancel' });

		await onPressLoginOnWeb(server);

		expect(store.dispatch).not.toHaveBeenCalled();
	});
});
