import { useMutation, useQueryClient } from "@tanstack/react-query";

import { authApi, type AuthenticatorAction } from "@/data/api/authApi";
import { workspaceApi } from "@/data/api/workspaceApi";
import {
  SocialRegistrationRequiredError,
  TwoFactorRequiredError,
} from "@/data/models/auth";
import type { WorkspaceBusinessInput } from "@/data/models/workspace";
import { useSessionStore } from "@/state/sessionStore";

export function useLoginMutation() {
  const setAuthenticated = useSessionStore((s) => s.setAuthenticated);
  const setPendingChallenge = useSessionStore((s) => s.setPendingChallenge);

  return useMutation({
    mutationFn: ({ email, password }: { email: string; password: string }) =>
      authApi.login(email.trim(), password),
    onSuccess: (user) => {
      setAuthenticated(user);
    },
    onError: (error) => {
      if (error instanceof TwoFactorRequiredError) {
        setPendingChallenge(error.challenge);
      }
    },
  });
}

export function useRegisterMutation() {
  const setAuthenticated = useSessionStore((s) => s.setAuthenticated);

  return useMutation({
    mutationFn: ({
      name,
      email,
      password,
    }: {
      name: string;
      email: string;
      password: string;
    }) => authApi.register(name.trim(), email.trim(), password),
    onSuccess: (user) => {
      setAuthenticated(user);
    },
  });
}

export function useSendTwoFactorMutation() {
  return useMutation({
    mutationFn: ({
      challengeId,
      channel,
    }: {
      challengeId: string;
      channel: string;
    }) => authApi.sendTwoFactorCode(challengeId, channel),
  });
}

export function useVerifyTwoFactorMutation() {
  const setAuthenticated = useSessionStore((s) => s.setAuthenticated);

  return useMutation({
    mutationFn: ({
      challengeId,
      code,
      recovery,
    }: {
      challengeId: string;
      code: string;
      recovery: boolean;
    }) => authApi.verifyTwoFactor(challengeId, code.trim(), recovery),
    onSuccess: (user) => {
      setAuthenticated(user);
    },
  });
}

export function useSendPasswordResetMutation() {
  return useMutation({
    mutationFn: (email: string) => authApi.sendPasswordReset(email.trim()),
  });
}

export function useVerifyResetCodeMutation() {
  return useMutation({
    mutationFn: ({ email, code }: { email: string; code: string }) =>
      authApi.verifyPasswordResetCode(email.trim(), code.trim()),
  });
}

export function useResetPasswordMutation() {
  return useMutation({
    mutationFn: ({
      email,
      resetToken,
      password,
    }: {
      email: string;
      resetToken: string;
      password: string;
    }) => authApi.resetPassword(email.trim(), resetToken, password),
  });
}

export function useResendVerificationMutation() {
  return useMutation({
    mutationFn: () => authApi.resendVerification(),
  });
}

export function useSocialLoginMutation() {
  const setAuthenticated = useSessionStore((s) => s.setAuthenticated);
  const setPendingChallenge = useSessionStore((s) => s.setPendingChallenge);
  const setSocialRegistration = useSessionStore((s) => s.setSocialRegistration);

  return useMutation({
    mutationFn: ({
      provider,
      identityToken,
      nonce,
      appleName,
      code,
    }: {
      provider: "google" | "apple";
      identityToken?: string;
      nonce?: string;
      appleName?: string;
      /** One-time code from the browser Google flow (replaces identityToken). */
      code?: string;
    }) =>
      code
        ? authApi.googleExchange(code)
        : authApi.socialLogin(provider, identityToken ?? "", nonce, appleName),
    onSuccess: (user) => {
      setAuthenticated(user);
    },
    onError: (error) => {
      if (error instanceof TwoFactorRequiredError) {
        setPendingChallenge(error.challenge);
      } else if (error instanceof SocialRegistrationRequiredError) {
        setSocialRegistration(error.registration);
      }
    },
  });
}

export function useFinishSocialRegistrationMutation() {
  const setAuthenticated = useSessionStore((s) => s.setAuthenticated);

  return useMutation({
    mutationFn: ({
      ticket,
      name,
      workspace,
    }: {
      ticket: string;
      name: string;
      workspace: string;
    }) =>
      authApi.finishSocialRegistration(ticket, name.trim(), workspace.trim()),
    onSuccess: (user) => {
      setAuthenticated(user);
    },
  });
}

export function useRefreshSessionMutation() {
  const refreshUser = useSessionStore((s) => s.refreshUser);

  return useMutation({
    mutationFn: () => refreshUser(),
  });
}

export function useChangeAuthenticatorMutation() {
  const setAuthenticated = useSessionStore((s) => s.setAuthenticated);

  return useMutation({
    mutationFn: ({
      action,
      password,
      code,
    }: {
      action: AuthenticatorAction;
      password: string;
      code?: string;
    }) => authApi.changeAuthenticator(action, password, code),
    onSuccess: (result) => {
      setAuthenticated(result.user);
    },
  });
}

export function useSaveWorkspaceMutation() {
  const queryClient = useQueryClient();
  const setAuthenticated = useSessionStore((s) => s.setAuthenticated);

  return useMutation({
    mutationFn: ({
      input,
      create,
      currentWorkspaceId,
    }: {
      input: WorkspaceBusinessInput;
      create: boolean;
      currentWorkspaceId?: number | null;
    }) => workspaceApi.saveBusiness(input, create, currentWorkspaceId),
    onSuccess: (user) => {
      setAuthenticated(user);
      void queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      void queryClient.invalidateQueries({ queryKey: ["workspace-options"] });
      void queryClient.invalidateQueries({ queryKey: ["company-settings"] });
    },
  });
}

export function useSignOutMutation() {
  const queryClient = useQueryClient();
  const signOut = useSessionStore((s) => s.signOut);

  return useMutation({
    mutationFn: async () => {
      await signOut();
      queryClient.clear();
    },
  });
}
