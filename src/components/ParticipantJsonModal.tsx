import React from "react";
import {
  Modal,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { appStyles as styles } from "../App.styles";
import { ExerciseMetrics } from "../../packages/types";

type ParticipantJsonModalProps = {
  visible: boolean;
  selectedResearcherId: string | null;
  researcherMetrics: Record<string, ExerciseMetrics[]>;
  onClose: () => void;
};

export const ParticipantJsonModal: React.FC<ParticipantJsonModalProps> = ({
  visible,
  selectedResearcherId,
  researcherMetrics,
  onClose,
}) => (
  <Modal visible={visible} transparent animationType="fade">
    <View style={styles.modalOverlay}>
      <View style={[styles.statsCard, { maxHeight: 520 }]}>
        <Text style={styles.modalTitle}>Participant JSON</Text>
        <ScrollView style={{ maxHeight: 420 }}>
          <Text style={styles.modalLine}>
            {selectedResearcherId
              ? JSON.stringify(
                  researcherMetrics[selectedResearcherId] || [],
                  null,
                  2,
                )
              : "No data"}
          </Text>
        </ScrollView>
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

export default ParticipantJsonModal;
