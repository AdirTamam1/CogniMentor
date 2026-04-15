import AsyncStorage from "@react-native-async-storage/async-storage";
import React from "react";
import {
  Modal,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { appStyles as styles } from "../App.styles";
import { ExerciseMetrics, User } from "../../packages/types";

type ResearcherMetricsModalProps = {
  visible: boolean;
  participants: User[];
  researcherMetrics: Record<string, ExerciseMetrics[]>;
  metricsKey: (userId: string) => string;
  onClose: () => void;
  onOpenJson: (participantId: string) => void;
  onRefreshParticipantMetrics: (
    participantId: string,
    metrics: ExerciseMetrics[],
  ) => void;
};

export const ResearcherMetricsModal: React.FC<ResearcherMetricsModalProps> = ({
  visible,
  participants,
  researcherMetrics,
  metricsKey,
  onClose,
  onOpenJson,
  onRefreshParticipantMetrics,
}) => (
  <Modal visible={visible} transparent animationType="slide">
    <View style={styles.modalOverlay}>
      <View style={styles.statsCard}>
        <Text style={styles.modalTitle}>Metrics per participant</Text>
        <ScrollView style={{ maxHeight: 360 }}>
          {participants.map((participant) => {
            const metrics = researcherMetrics[participant.id] || [];
            return (
              <View key={participant.id} style={styles.statsRow}>
                <Text style={styles.statsRowTitle}>
                  {participant.firstName} {participant.lastName} ({participant.id})
                </Text>
                <Text style={styles.statsRowText}>Records: {metrics.length}</Text>
                <View style={{ flexDirection: "row", gap: 8, marginTop: 6 }}>
                  <TouchableOpacity
                    onPress={() => onOpenJson(participant.id)}
                    style={[
                      styles.completeButton,
                      styles.completeButtonRaised,
                    ]}
                  >
                    <Text style={styles.completeButtonText}>View JSON</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={async () => {
                      try {
                        const raw = await AsyncStorage.getItem(
                          metricsKey(participant.id),
                        );
                        const refreshedMetrics = raw
                          ? (JSON.parse(raw) as ExerciseMetrics[])
                          : [];
                        onRefreshParticipantMetrics(
                          participant.id,
                          refreshedMetrics,
                        );
                      } catch (error) {
                        console.warn(
                          "Failed to reload metrics for",
                          participant.id,
                          error,
                        );
                      }
                    }}
                    style={[
                      styles.completeButton,
                      styles.completeButtonOutlined,
                      { marginLeft: 8 },
                    ]}
                  >
                    <Text
                      style={[
                        styles.completeButtonText,
                        { color: "#1f2937" },
                      ]}
                    >
                      Refresh
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}
        </ScrollView>
        {Object.keys(researcherMetrics).length === 0 && (
          <Text style={[styles.modalLine, { marginTop: 8 }]}>
            No persisted metrics found. Make sure participants completed steps
            first.
          </Text>
        )}
        <TouchableOpacity
          onPress={onClose}
          style={[
            styles.completeButton,
            styles.completeButtonRaised,
            { marginTop: 12 },
          ]}
        >
          <Text style={styles.completeButtonText}>Close</Text>
        </TouchableOpacity>
      </View>
    </View>
  </Modal>
);

export default ResearcherMetricsModal;
