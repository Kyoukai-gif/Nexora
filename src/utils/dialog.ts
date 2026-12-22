import { Alert, Platform } from 'react-native';

export interface DialogButton {
  text: string;
  style?: 'default' | 'cancel' | 'destructive';
  onPress?: () => void;
}

export function showAlert(title: string, message?: string, buttons: DialogButton[] = []): void {
  if (Platform.OS !== 'web') {
    Alert.alert(title, message, buttons);
    return;
  }
  if (typeof window === 'undefined') return;
  const content = [title, message].filter(Boolean).join('\n\n');
  if (buttons.length === 0) {
    window.alert(content);
    return;
  }
  if (buttons.length === 2 && buttons.some((button) => button.style === 'cancel')) {
    const confirmed = window.confirm(content);
    const action = confirmed ? buttons.find((button) => button.style !== 'cancel') : buttons.find((button) => button.style === 'cancel');
    action?.onPress?.();
    return;
  }
  const options = buttons.map((button, index) => `${index + 1}. ${button.text}`).join('\n');
  const choice = window.prompt(`${content}\n\n${options}`, '1');
  if (choice === null) return;
  const index = Number(choice) - 1;
  if (Number.isInteger(index) && index >= 0 && index < buttons.length) buttons[index]?.onPress?.();
}
