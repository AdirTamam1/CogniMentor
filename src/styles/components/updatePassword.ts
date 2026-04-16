import { StyleSheet } from "react-native";

export const updatePasswordStyles = StyleSheet.create({
  root: {
    flexGrow: 1,
    backgroundColor: "#e5f6fd",
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
  },
  inner: {
    backgroundColor: "#fff",
    width: "100%",
    maxWidth: 460,
    padding: 20,
    borderRadius: 12,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 10,
    elevation: 3,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 6,
    textAlign: "right",
  },
  subtitle: {
    fontSize: 14,
    color: "#1f2937",
    marginBottom: 12,
    textAlign: "right",
  },
  formRow: {
    marginBottom: 10,
  },
  label: {
    fontWeight: "700",
    marginBottom: 4,
    color: "#1f2937",
    textAlign: "right",
  },
  input: {
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 8,
    padding: 10,
    fontSize: 16,
    backgroundColor: "#fff",
    color: "#111827",
    textAlign: "right",
  },
  readOnlyInput: {
    backgroundColor: "#f8fafc",
    color: "#334155",
  },
  passwordRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  passwordInput: {
    flex: 1,
  },
  toggleButton: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#0284c7",
    paddingVertical: 10,
    paddingHorizontal: 10,
    backgroundColor: "#ecfeff",
  },
  toggleButtonText: {
    color: "#0369a1",
    fontWeight: "700",
    fontSize: 12,
  },
  rulesContainer: {
    marginTop: 6,
    marginBottom: 12,
    borderRadius: 10,
    padding: 10,
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  ruleText: {
    fontSize: 13,
    marginBottom: 6,
    textAlign: "right",
    lineHeight: 18,
  },
  ruleNeutral: {
    color: "#334155",
  },
  rulePass: {
    color: "#15803d",
    fontWeight: "700",
  },
  ruleFail: {
    color: "#dc2626",
    fontWeight: "700",
  },
  buttonsRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
  },
  saveButton: {
    flex: 1,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
  },
  saveButtonEnabled: {
    backgroundColor: "#16a34a",
  },
  saveButtonDisabled: {
    backgroundColor: "#9ca3af",
  },
  cancelButton: {
    flex: 1,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
    backgroundColor: "#dc2626",
  },
  buttonLabel: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 16,
  },
  fallbackText: {
    fontSize: 14,
    color: "#334155",
    textAlign: "center",
    marginBottom: 12,
  },
  singleButton: {
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 18,
    backgroundColor: "#dc2626",
    alignSelf: "center",
  },
});
