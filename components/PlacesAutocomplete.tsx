import React, { forwardRef, useImperativeHandle, useState, useRef, useEffect } from 'react';
import {
  View,
  TextInput,
  TouchableOpacity,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  StyleProp,
  ViewStyle,
  TextStyle,
  TextInputProps,
} from 'react-native';
import {
  autocompletePlaces,
  getPlaceDetails,
  AutocompletePrediction,
  NormalizedPlaceDetails,
} from '../lib/googlePlaces';
import { ScrapbookColors, ScrapbookFonts } from '../constants/Colors';

export interface PlacesAutocompleteRef {
  setAddressText: (text: string) => void;
  clear: () => void;
  focus: () => void;
  blur: () => void;
}

interface PlacesAutocompleteProps {
  placeholder?: string;
  fetchDetails?: boolean;
  includedPrimaryTypes?: string[];
  includedRegionCodes?: string[];
  onPress: (data: AutocompletePrediction, details: NormalizedPlaceDetails | null) => void;
  textInputProps?: TextInputProps;
  styles?: {
    container?: StyleProp<ViewStyle>;
    textInputContainer?: StyleProp<ViewStyle>;
    textInput?: StyleProp<TextStyle>;
    listView?: StyleProp<ViewStyle>;
    row?: StyleProp<ViewStyle>;
    description?: StyleProp<TextStyle>;
  };
  debounceMs?: number;
}

export const PlacesAutocomplete = forwardRef<PlacesAutocompleteRef, PlacesAutocompleteProps>(
  (
    {
      placeholder = 'Rechercher...',
      fetchDetails = false,
      includedPrimaryTypes,
      includedRegionCodes,
      onPress,
      textInputProps,
      styles: customStyles,
      debounceMs = 250,
    },
    ref
  ) => {
    const isControlled = textInputProps?.value !== undefined;
    const [internalText, setInternalText] = useState(textInputProps?.value || '');
    const [predictions, setPredictions] = useState<AutocompletePrediction[]>([]);
    const [showList, setShowList] = useState(false);
    const [loading, setLoading] = useState(false);
    const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
    const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const suppressNextSearchRef = useRef(false);

    const textValue = isControlled ? textInputProps!.value! : internalText;

    useImperativeHandle(ref, () => ({
      setAddressText: (text: string) => {
        suppressNextSearchRef.current = true;
        setInternalText(text);
        setPredictions([]);
        setShowList(false);
      },
      clear: () => {
        suppressNextSearchRef.current = true;
        setInternalText('');
        setPredictions([]);
        setShowList(false);
        textInputProps?.onChangeText?.('');
      },
      focus: () => inputRef.current?.focus(),
      blur: () => inputRef.current?.blur(),
    }));

    useEffect(() => {
      return () => {
        if (debounceRef.current) clearTimeout(debounceRef.current);
      };
    }, []);

    const handleChangeText = (text: string) => {
      if (!isControlled) {
        setInternalText(text);
      }
      textInputProps?.onChangeText?.(text);

      if (suppressNextSearchRef.current) {
        suppressNextSearchRef.current = false;
        return;
      }

      if (debounceRef.current) clearTimeout(debounceRef.current);

      if (text.trim().length < 2) {
        setPredictions([]);
        setShowList(false);
        return;
      }

      debounceRef.current = setTimeout(async () => {
        setLoading(true);
        try {
          const results = await autocompletePlaces(text, {
            includedPrimaryTypes,
            includedRegionCodes,
          });
          setPredictions(results);
          setShowList(results.length > 0);
        } catch (err) {
          console.error('[PlacesAutocomplete] error:', err);
          setPredictions([]);
          setShowList(false);
        } finally {
          setLoading(false);
        }
      }, debounceMs);
    };

    const handleSelect = async (prediction: AutocompletePrediction) => {
      suppressNextSearchRef.current = true;
      setShowList(false);
      setPredictions([]);

      if (!isControlled) {
        setInternalText(prediction.description);
      }

      if (fetchDetails) {
        setLoading(true);
        try {
          const details = await getPlaceDetails(prediction.place_id);
          onPress(prediction, details);
        } catch (err) {
          console.error('[PlacesAutocomplete] details error:', err);
          onPress(prediction, null);
        } finally {
          setLoading(false);
        }
      } else {
        onPress(prediction, null);
      }
    };

    return (
      <View style={[defaultStyles.container, customStyles?.container]}>
        <View style={[defaultStyles.inputContainer, customStyles?.textInputContainer]}>
          <TextInput
            ref={inputRef}
            placeholder={placeholder}
            placeholderTextColor={ScrapbookColors.ink + '60'}
            {...textInputProps}
            value={textValue}
            onChangeText={handleChangeText}
            style={[defaultStyles.textInput, textInputProps?.style, customStyles?.textInput]}
          />
          {loading && (
            <ActivityIndicator
              size="small"
              color={ScrapbookColors.ink}
              style={defaultStyles.loader}
            />
          )}
        </View>

        {showList && predictions.length > 0 && (
          <ScrollView
            keyboardShouldPersistTaps="handled"
            nestedScrollEnabled={true}
            style={[defaultStyles.listView, customStyles?.listView]}
          >
            {predictions.map((item) => (
              <TouchableOpacity
                key={item.place_id}
                style={[defaultStyles.row, customStyles?.row]}
                onPress={() => handleSelect(item)}
                activeOpacity={0.7}
              >
                <Text
                  style={[defaultStyles.description, customStyles?.description]}
                  numberOfLines={2}
                >
                  {item.description}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}
      </View>
    );
  }
);

PlacesAutocomplete.displayName = 'PlacesAutocomplete';

const defaultStyles = StyleSheet.create({
  container: {
    zIndex: 10,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  textInput: {
    flex: 1,
    color: ScrapbookColors.ink,
    fontFamily: ScrapbookFonts.workSansMedium,
    fontSize: 14,
  },
  loader: {
    marginLeft: 8,
  },
  listView: {
    maxHeight: 220,
    backgroundColor: ScrapbookColors.card,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
    marginTop: 4,
  },
  row: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: ScrapbookColors.ink + '20',
  },
  description: {
    fontFamily: ScrapbookFonts.workSansMedium,
    fontSize: 14,
    color: ScrapbookColors.ink,
  },
});
