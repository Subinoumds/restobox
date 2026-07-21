import React, { createContext, useContext, useState, ReactNode } from 'react';
import { Modal, View, Text, StyleSheet, TouchableWithoutFeedback, Animated } from 'react-native';
import { Colors, Fonts, FontSizes, BorderRadius, Spacing, Shadows } from '../constants/Colors';
import { Button } from '../components/ui/Button';

type AlertButtonStyle = 'default' | 'cancel' | 'destructive';

interface AlertButton {
  text: string;
  onPress?: () => void;
  style?: AlertButtonStyle;
}

interface AlertState {
  visible: boolean;
  title: string;
  message?: string;
  buttons: AlertButton[];
}

interface AlertContextType {
  showAlert: (title: string, message?: string, buttons?: AlertButton[]) => void;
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
  });

  const showAlert = (title: string, message?: string, buttons?: AlertButton[]) => {
    setAlertState({
      visible: true,
      title,
      message,
      buttons: buttons || [{ text: 'OK' }],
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
        button.onPress!();
      }, 100);
    }
  };

  const getVariantForStyle = (style?: AlertButtonStyle) => {
    if (style === 'cancel') return 'secondary';
    if (style === 'destructive') return 'danger';
    return 'primary';
  };

  return (
    <AlertContext.Provider value={{ showAlert }}>
      {children}
      {alertState.visible && (
        <Modal transparent visible={alertState.visible} animationType="fade" onRequestClose={hideAlert}>
          <TouchableWithoutFeedback onPress={hideAlert}>
            <View style={styles.overlay}>
              <TouchableWithoutFeedback onPress={() => {}}>
                <View style={styles.alertContainer}>
                  <Text style={styles.title}>{alertState.title}</Text>
                  {alertState.message ? (
                    <Text style={styles.message}>{alertState.message}</Text>
                  ) : null}
                  <View style={styles.buttonContainer}>
                    {alertState.buttons.map((button, index) => (
                      <Button
                        key={index}
                        title={button.text}
                        onPress={() => handleButtonPress(button)}
                        variant={getVariantForStyle(button.style)}
                        size="md"
                        style={([
                          styles.button,
                          alertState.buttons.length === 2 ? { flex: 1 } : { width: '100%' },
                          alertState.buttons.length === 2 && index === 0 ? { marginRight: Spacing.sm } : undefined,
                          alertState.buttons.length > 2 && index > 0 ? { marginTop: Spacing.sm } : undefined
                        ] as any)}
                      />
                    ))}
                  </View>
                </View>
              </TouchableWithoutFeedback>
            </View>
          </TouchableWithoutFeedback>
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
  alertContainer: {
    backgroundColor: Colors.surfaceCream,
    borderRadius: BorderRadius.xl,
    padding: Spacing.xl,
    width: '100%',
    maxWidth: 400,
    ...Shadows.elevated,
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
  buttonContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    width: '100%',
  },
  button: {
    // Button base styles handled by the Button component
  },
});
