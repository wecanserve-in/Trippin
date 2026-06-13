import * as AuthSession from "expo-auth-session";
import * as WebBrowser from "expo-web-browser";

WebBrowser.maybeCompleteAuthSession();

const webClientId =
  "439204702970-odlva2ha6j3it68b5pq0fn8mqmtkrqe2.apps.googleusercontent.com";

export function useGoogleAuthRequest() {
  const redirectUri = AuthSession.makeRedirectUri({
    useProxy: true,
  });

  const [request, response, promptAsync] =
    AuthSession.useAuthRequest(
      {
        clientId: webClientId,
        redirectUri,
        responseType: AuthSession.ResponseType.IdToken,
        scopes: ["openid", "profile", "email"],
        usePKCE: false,
        extraParams: {
          nonce: String(Date.now()),
          prompt: "select_account",
        },
      },
      {
        authorizationEndpoint:
          "https://accounts.google.com/o/oauth2/v2/auth",
      }
    );

  return [
    request,
    response,
    () => promptAsync({ useProxy: true }),
  ];
}