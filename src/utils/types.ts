/** Browser-controlled, one-use PWA installation event. */
export interface InstallationPrompt extends Event {
    prompt: () => Promise<void>;
    userChoice: Promise<{outcome: 'accepted' | 'dismissed'}>;
}
