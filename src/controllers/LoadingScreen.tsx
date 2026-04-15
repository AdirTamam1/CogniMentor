import React from "react";
import { SafeAreaView, StatusBar, Text, View } from "react-native";
import { appStyles as styles } from "../App.styles";

type Props = {
  message: string;
};

export const LoadingScreen: React.FC<Props> = ({ message }) => (
  <SafeAreaView style={styles.container}>
    <StatusBar barStyle="dark-content" />
    <View style={styles.loadingContainer}>
      <Text style={styles.loadingText}>{message}</Text>
    </View>
  </SafeAreaView>
);

export default LoadingScreen;
