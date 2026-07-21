import React, { createContext, useContext, useState, ReactNode } from 'react';
import { Modal, View, Text, StyleSheet, TouchableWithoutFeedback, TextInput, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { Colors, Fonts, FontSizes, BorderRadius, Spacing, Shadows } from '../constants/Colors';
import { Button } from '../components/ui/Button';

type AlertButtonStyle = 'default' | 'cancel' | 'destructive';

interface AlertButton {
  text: string;
  onPress?: (inputValue?: string) => void;
  style?: AlertButtonStyle;
}

interface AlertState {
  visible: boolean;
  title: string;
  message?: string;
  buttons: AlertButton[];
  type: 'alert' | 'prompt' | 'actionsheet';
  placeholder?: string;
}

interface AlertContextType {
  showAlert: (title: string, message?: string, buttons?: AlertButton[]) => void;
  showPrompt: (title: string, message?: string, buttons?: AlertButton[], placeholder?: string) => void;
  showActionSheet: (title: string, buttons: AlertButton[]) => void;
}

const AlertContext = createContext<AlertContextType | undefined>(undefined);

export const useAlert = () => {
  const context = useContext(AlertContext);
  if (!context) {
    throw new Error('useAlert must be used within an AlertProvider');
  }
  return context;
};

export const AlertProvider = ({ children }: { children: ReactNode }) => {
  const [alertState, setAlertState] = useState<AlertState>({
    visible: false,
    title: '',
    message: '',
    buttons: [],
    type: 'alert',
  });
  const [inputValue, setInputValue] = useState('');

  const showAlert = (title: string, message?: string, buttons?: AlertButton[]) => {
    setInputValue('');
    setAlertState({
      visible: true,
      title,
      message,
      buttons: buttons || [{ text: 'OK' }],
      type: 'alert'
    });
  };

  const showPrompt = (title: string, message?: string, buttons?: AlertButton[], placeholder?: string) => {
    setInputValue('');
    setAlertState({
      visible: true,
      title,
      message,
      buttons: buttons || [{ text: 'OK' }],
      type: 'prompt',
      placeholder
    });
  };

  const showActionSheet = (title: string, buttons: AlertButton[]) => {
    setInputValue('');
    setAlertState({
      visible: true,
      title,
      buttons,
      type: 'actionsheet'
    });
  };

  const hideAlert = () => {
    setAlertState((prev) => ({ ...prev, visible: false }));
  };

  const handleButtonPress = (button: AlertButton) => {
    hideAlert();
    if (button.onPress) {
      // Small timeout to allow modal closing animation
      setTimeout(() => {
        button.onPress!(alertState.type === 'prompt' ? inputValue : undefined);
      }, 100);
    }
  };

  const getVariantForStyle = (style?: AlertButtonStyle) => {
    if (style === 'cancel') return 'secondary';
    if (style === 'destructive') return 'danger';
    return 'primary';
  };

  return (
    <AlertContext.Provider value={{ showAlert, showPrompt, showActionSheet }}>
      {children}
      {alertState.visible && (
        <Modal transparent visible={alertState.visible} animationType={alertState.type === 'actionsheet' ? 'slide' : 'fade'} onRequestClose={hideAlert}>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
            <TouchableWithoutFeedback onPress={hideAlert}>
              <View style={[styles.overlay, alertState.type === 'actionsheet' && styles.overlayBottom]}>
                <TouchableWithoutFeedback onPress={() => {}}>
                  <View style={[styles.alertContainer, alertState.type === 'actionsheet' && styles.actionSheetContainer]}>
                    <Text style={styles.title}>{alertState.title}</Text>
                    {alertState.message ? (
                      <Text style={styles.message}>{alertState.message}</Text>
                    ) : null}
                    
                    {alertState.type === 'prompt' && (
                      <TextInput
                        style={styles.input}
                        placeholder={alertState.placeholder || "Saisissez ici..."}
                        placeholderTextColor={Colors.outlineVariant}
                        value={inputValue}
                        onChangeText={setInputValue}
                        autoFocus
                      />
                    )}

                    <View style={alertState.type === 'actionsheet' ? styles.actionSheetButtonContainer : styles.buttonContainer}>
                      {alertState.buttons.map((button, index) => (
                        <Button
                          key={index}
                          title={button.text}
                          onPress={() => handleButtonPress(button)}
                          variant={getVariantForStyle(button.style)}
                          size="md"
                          style={([
                            alertState.type === 'actionsheet' ? { width: '100%', marginBottom: Spacing.sm } : (
                              alertState.buttons.length === 2 ? { flex: 1 } : { width: '100%' }
                            ),
                            alertState.buttons.length === 2 && index === 0 && alertState.type !== 'actionsheet' ? { marginRight: Spacing.sm } : undefined,
                            alertState.buttons.length > 2 && index > 0 && alertState.type !== 'actionsheet' ? { marginTop: Spacing.sm } : undefined
                          ] as any)}
                        />
                      ))}
                    </View>
                  </View>
                </TouchableWithoutFeedback>
              </View>
            </TouchableWithoutFeedback>
          </KeyboardAvoidingView>
        </Modal>
      )}
    </AlertContext.Provider>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  overlayBottom: {
    justifyContent: 'flex-end',
    paddingBottom: Platform.OS === 'ios' ? 40 : Spacing.xl,
  },
  alertContainer: {
    backgroundColor: Colors.surfaceCream,
    borderRadius: BorderRadius.xl,
    padding: Spacing.xl,
    width: '100%',
    maxWidth: 400,
    ...Shadows.elevated,
  },
  actionSheetContainer: {
    maxWidth: '100%',
    borderRadius: BorderRadius.xl,
    paddingBottom: Spacing.xl,
  },
  title: {
    fontFamily: 'DMSerifDisplay',
    fontSize: 24,
    color: Colors.onSurface,
    marginBottom: Spacing.sm,
    textAlign: 'center',
  },
  message: {
    fontFamily: Fonts.body,
    fontSize: FontSizes.bodyLg.fontSize,
    color: Colors.onSurfaceVariant,
    textAlign: 'center',
    marginBottom: Spacing.xl,
    lineHeight: 22,
  },
  input: {
    backgroundColor: Colors.surface,
    borderColor: Colors.outlineVariant,
    borderWidth: 1,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    fontFamily: Fonts.body,
    fontSize: FontSizes.bodyLg.fontSize,
    color: Colors.onSurface,
    marginBottom: Spacing.xl,
    minHeight: 50,
  },
  buttonContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    width: '100%',
  },
  actionSheetButtonContainer: {
    flexDirection: 'column',
    width: '100%',
  },
  button: {
    // Button base styles handled by the Button component
  },
});
