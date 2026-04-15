import React, { useEffect, useMemo, useState } from "react";
import {
    FlatList,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { Diagnosis, Gender, Group, User } from "../../packages/types";
import { AppHeader } from "./DashboardLayout";

interface Props {
  user: User;
  participants: User[];
  onCreateParticipant: (body: {
    participantId: string;
    firstName: string;
    lastName: string;
    gender: number;
    dateOfBirth: string;
    school: string;
    city: string;
    group: number | string;
    diagnoses: string[];
    medication: number;
    sas: number;
    status?: string;
    age?: number;
    subgroup?: number;
    currentSession?: number;
    currentStep?: number;
    id?: string;
  }) => Promise<User>;
  onUpdateParticipant: (
    pathParticipantId: string,
    body: {
      participantId: string;
      firstName: string;
      lastName: string;
      gender: number;
      dateOfBirth: string;
      school: string;
      city: string;
      group: number;
      diagnoses: string[];
      medication: number;
      sas: number;
      subgroup?: number;
      age?: number;
      status?: string;
      currentSession?: number;
      currentStep?: number;
    },
  ) => Promise<User>;
  onDeleteParticipant: (pathParticipantId: string) => Promise<void>;
  onBack: () => void;
}

const genderLabel = (gender?: string | number) => {
  if (
    gender === Gender.Female ||
    (typeof gender === "string" && gender.toLowerCase().startsWith("f"))
  ) {
    return "נקבה";
  }
  if (
    gender === Gender.Male ||
    (typeof gender === "string" && gender.toLowerCase().startsWith("m"))
  ) {
    return "זכר";
  }
  return "-";
};

const formatDiagnosis = (item: User) => {
  const diagnoses = (item as any).diagnoses;
  if (Array.isArray(diagnoses) && diagnoses.length > 0) {
    return diagnoses.join(", ");
  }
  if ((item as any).diagnosis) {
    return (item as any).diagnosis;
  }
  return "-";
};

const formatInstitution = (item: User) => {
  const schoolId = (item as any).schoolId;
  const school = item.school;
  if (schoolId && school) {
    return `${schoolId} - ${school}`;
  }
  return school || schoolId || "-";
};

const computeAgeFromDateOfBirth = (dateOfBirth?: string) => {
  const raw = String(dateOfBirth ?? "").trim();
  if (!raw) return undefined;

  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const dmy = raw.match(/^(\d{2})-(\d{2})-(\d{4})$/);

  let birthYear: number;
  let birthMonth: number;
  let birthDay: number;

  if (iso) {
    birthYear = Number(iso[1]);
    birthMonth = Number(iso[2]);
    birthDay = Number(iso[3]);
  } else if (dmy) {
    birthYear = Number(dmy[3]);
    birthMonth = Number(dmy[2]);
    birthDay = Number(dmy[1]);
  } else {
    return undefined;
  }

  if (!birthYear || !birthMonth || !birthDay) return undefined;

  const today = new Date();
  let age = today.getFullYear() - birthYear;
  const currentMonth = today.getMonth() + 1;
  const currentDay = today.getDate();

  if (
    currentMonth < birthMonth ||
    (currentMonth === birthMonth && currentDay < birthDay)
  ) {
    age -= 1;
  }

  if (!Number.isFinite(age) || age < 0) return undefined;
  return age;
};

const formatDateOnly = (value?: string) => {
  const raw = String(value ?? "").trim();
  if (!raw) return "-";

  const isoDate = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoDate) {
    const [, year, month, day] = isoDate;
    return `${day}-${month}-${year}`;
  }

  const dmy = raw.match(/^(\d{2}-\d{2}-\d{4})$/);
  if (dmy) return raw;

  return raw;
};

const DIAGNOSIS_OPTIONS: Diagnosis[] = [
  Diagnosis.ADHD,
  Diagnosis.SLD_RD,
  Diagnosis.SLD_WD,
  Diagnosis.DCD,
  Diagnosis.ASD,
  Diagnosis.IDD,
  Diagnosis.NONE,
];

const initialFormState = {
  participantId: "",
  firstName: "",
  lastName: "",
  gender: Gender.Male,
  birthDate: "",
  school: "",
  city: "",
  group: "trial" as "trial" | "control",
  diagnoses: [] as Diagnosis[],
  treatment: false,
  sas: "" as "" | "1" | "2" | "3" | "4",
};

export const ManageParticipants: React.FC<Props> = ({
  user,
  participants,
  onCreateParticipant,
  onUpdateParticipant,
  onDeleteParticipant,
  onBack,
}) => {
  const [query, setQuery] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [editingPathParticipantId, setEditingPathParticipantId] = useState<
    string | null
  >(null);
  const [editingSourceParticipant, setEditingSourceParticipant] =
    useState<User | null>(null);
  const [formState, setFormState] = useState(initialFormState);
  const [participantsData, setParticipantsData] =
    useState<User[]>(participants);

  useEffect(() => {
    setParticipantsData(participants);
  }, [participants]);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return participantsData;
    return participantsData.filter((p) => {
      const name = `${p.firstName || ""} ${p.lastName || ""}`.toLowerCase();
      return name.includes(term);
    });
  }, [query, participantsData]);

  const renderRow = ({ item }: { item: User }) => (
    <View style={styles.row}>
      <View style={[styles.cell, styles.actionsCell]}>
        <TouchableOpacity
          style={styles.actionButton}
          onPress={async () => {
            try {
              const pathParticipantId = String(
                item.participantId ?? item.id ?? "",
              ).trim();
              if (!pathParticipantId) return;

              await onDeleteParticipant(pathParticipantId);
              setParticipantsData((prev) =>
                prev.filter(
                  (participant) =>
                    String(participant.participantId ?? participant.id) !==
                    pathParticipantId,
                ),
              );
            } catch (error: any) {
              setFormError(error?.message || "מחיקה נכשלה");
            }
          }}
        >
          <Text style={styles.actionButtonText}>🗑️</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => {
            setFormState({
              participantId: item.participantId ?? "",
              firstName: item.firstName ?? "",
              lastName: item.lastName ?? "",
              gender: item.gender ?? Gender.Male,
              birthDate: item.dateOfBirth ?? "",
              school: item.school ?? "",
              city: item.city ?? "",
              group:
                item.group === Group.Training
                  ? "trial"
                  : item.group === Group.Mediated
                    ? "control"
                    : "trial",
              diagnoses:
                (item as any).diagnoses ??
                ((item as any).diagnosis ? [(item as any).diagnosis] : []),
              treatment:
                typeof (item as any).medication === "number"
                  ? Number((item as any).medication) === 1
                  : ((item as any).treatment ?? false),
              sas:
                Number((item as any).sas ?? (item as any).ses ?? NaN) >= 1 &&
                Number((item as any).sas ?? (item as any).ses ?? NaN) <= 4
                  ? String((item as any).sas ?? (item as any).ses) as
                      | "1"
                      | "2"
                      | "3"
                      | "4"
                  : "",
            });
            setFormError("");
            setEditingPathParticipantId(String(item.participantId ?? item.id));
            setEditingSourceParticipant(item);
            setIsCreating(true);
          }}
        >
          <Text style={styles.actionButtonText}>✏️</Text>
        </TouchableOpacity>
      </View>
      <Text style={[styles.cell, styles.serialCell]}>
        {((item as any).serialId ?? "-") as string | number}
      </Text>
      <Text style={[styles.cell, styles.idCell]}>
        {item.participantId ?? item.id}
      </Text>
      <Text style={[styles.cell, styles.nameCell]}>
        {item.firstName} {item.lastName}
      </Text>
      <Text style={[styles.cell, styles.groupCell]}>
        {item.group !== undefined && item.group !== null ? item.group : "-"}
      </Text>
      <Text style={[styles.cell, styles.institutionCell]}>
        {formatInstitution(item)}
      </Text>
      <Text style={[styles.cell, styles.cityCell]}>{item.city || "-"}</Text>
      <Text style={[styles.cell, styles.genderCell]}>
        {genderLabel(item.gender)}
      </Text>
      <Text style={[styles.cell, styles.ageCell]}>
        {computeAgeFromDateOfBirth(item.dateOfBirth) ?? item.age ?? "-"}
      </Text>
      <Text style={[styles.cell, styles.diagnosisCell]}>
        {formatDiagnosis(item)}
      </Text>
      <Text style={[styles.cell, styles.sasCell]}>
        {Number((item as any).sas ?? (item as any).ses ?? NaN) >= 1 &&
        Number((item as any).sas ?? (item as any).ses ?? NaN) <= 4
          ? String((item as any).sas ?? (item as any).ses)
          : "-"}
      </Text>
      <Text style={[styles.cell, styles.dateCell]}>
        {formatDateOnly(item.createdAt)}
      </Text>
      <Text style={[styles.cell, styles.statusCell]}>{item.status || "-"}</Text>
    </View>
  );

  const handleToggleDiagnosis = (diagnosis: Diagnosis) => {
    setFormState((prev) => {
      const has = prev.diagnoses.includes(diagnosis);
      const next = has
        ? prev.diagnoses.filter((item) => item !== diagnosis)
        : [
            ...prev.diagnoses.filter((item) => item !== Diagnosis.NONE),
            diagnosis,
          ];
      return { ...prev, diagnoses: next };
    });
  };

  const handleSaveParticipant = async () => {
    if (!["1", "2", "3", "4"].includes(String(formState.sas))) {
      setFormError("יש לבחור מצב סוציו-אקונומי בין 1 ל-4");
      return;
    }

    if (editingPathParticipantId) {
      try {
        setIsSaving(true);
        setFormError("");

        const payload = {
          participantId: String(formState.participantId || "").trim(),
          firstName: String(formState.firstName || "").trim(),
          lastName: String(formState.lastName || "").trim(),
          gender: Number(formState.gender),
          dateOfBirth: String(formState.birthDate || "").trim(),
          school: String(formState.school || "").trim(),
          city: String(formState.city || "").trim(),
          group: formState.group === "trial" ? Group.Training : Group.Mediated,
          diagnoses:
            formState.diagnoses.length > 0
              ? formState.diagnoses
              : [Diagnosis.NONE],
          medication: formState.treatment ? 1 : 0,
          sas: Number(formState.sas),
          subgroup: editingSourceParticipant?.subgroup,
          age: editingSourceParticipant?.age,
          status: editingSourceParticipant?.status,
          currentSession: editingSourceParticipant?.currentSession,
          currentStep: editingSourceParticipant?.currentStep,
        };

        const updated = await onUpdateParticipant(
          editingPathParticipantId,
          payload,
        );

        setParticipantsData((prev) =>
          prev.map((participant) =>
            String(participant.participantId ?? participant.id) ===
            editingPathParticipantId
              ? updated
              : participant,
          ),
        );

        setIsCreating(false);
        setEditingPathParticipantId(null);
        setEditingSourceParticipant(null);
        setFormState(initialFormState);
        return;
      } catch (error: any) {
        setFormError(error?.message || "שמירה נכשלה");
        return;
      } finally {
        setIsSaving(false);
      }
    }

    try {
      setIsSaving(true);
      setFormError("");

      const created = await onCreateParticipant({
        participantId: String(formState.participantId || "").trim(),
        firstName: String(formState.firstName || "").trim(),
        lastName: String(formState.lastName || "").trim(),
        gender: Number(formState.gender),
        dateOfBirth: String(formState.birthDate || "").trim(),
        school: String(formState.school || "").trim(),
        city: String(formState.city || "").trim(),
        group: formState.group === "trial" ? Group.Training : Group.Mediated,
        diagnoses:
          formState.diagnoses.length > 0
            ? formState.diagnoses
            : [Diagnosis.NONE],
        medication: formState.treatment ? 1 : 0,
        sas: Number(formState.sas),
        status: "Inactive",
        currentSession: 1,
        currentStep: 1,
      });

      setParticipantsData((prev) => [...prev, created]);
      setIsCreating(false);
      setEditingPathParticipantId(null);
      setEditingSourceParticipant(null);
      setFormError("");
      setFormState(initialFormState);
    } catch (error: any) {
      setFormError(error?.message || "שמירה נכשלה");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <AppHeader
        title="ניהול משתתפים"
        user={user}
        roleLabel="חוקר"
        roleIconSymbol={"🔍"}
        backgroundColor="#2563EB"
        onHome={onBack}
        onBack={onBack}
      />

      <View style={styles.content}>
        {!isCreating && (
          <View style={styles.actionBar}>
            <View style={styles.searchWrap}>
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="חיפוש לפי שם"
                placeholderTextColor="#888"
                style={styles.searchInput}
              />
            </View>
            <TouchableOpacity
              style={styles.createButton}
              onPress={() => setIsCreating(true)}
            >
              <Text style={styles.createButtonText}>הקמת משתתף חדש</Text>
            </TouchableOpacity>
          </View>
        )}

        {isCreating ? (
          <ScrollView
            contentContainerStyle={styles.formWrap}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.formSectionRow}>
              <View style={styles.formColumnWide}>
                <Text style={styles.formLabel}>שם פרטי</Text>
                <TextInput
                  value={formState.firstName}
                  onChangeText={(value) =>
                    setFormState((prev) => ({ ...prev, firstName: value }))
                  }
                  placeholder="שם פרטי"
                  placeholderTextColor="#888"
                  style={styles.formInput}
                  textAlign="right"
                />
              </View>
              <View style={styles.formColumnWide}>
                <Text style={styles.formLabel}>שם משפחה</Text>
                <TextInput
                  value={formState.lastName}
                  onChangeText={(value) =>
                    setFormState((prev) => ({ ...prev, lastName: value }))
                  }
                  placeholder="שם משפחה"
                  placeholderTextColor="#888"
                  style={styles.formInput}
                  textAlign="right"
                />
              </View>
            </View>

            <View style={styles.formSectionRow}>
              <View style={styles.formColumnWide}>
                <Text style={styles.formLabel}>מזהה משתתף</Text>
                <TextInput
                  value={formState.participantId}
                  onChangeText={(value) =>
                    setFormState((prev) => ({ ...prev, participantId: value }))
                  }
                  placeholder="הקלד מזהה"
                  placeholderTextColor="#888"
                  style={styles.formInput}
                  textAlign="right"
                />
              </View>
              <View style={styles.formColumnWide}>
                <Text style={styles.formLabel}>מגדר</Text>
                <View style={styles.formOptionRow}>
                  {[
                    { label: "זכר", value: Gender.Male },
                    { label: "נקבה", value: Gender.Female },
                  ].map((option) => (
                    <TouchableOpacity
                      key={option.label}
                      onPress={() =>
                        setFormState((prev) => ({
                          ...prev,
                          gender: option.value,
                        }))
                      }
                      style={[
                        styles.formOption,
                        formState.gender === option.value &&
                          styles.formOptionActive,
                      ]}
                    >
                      <Text
                        style={
                          formState.gender === option.value
                            ? styles.formOptionTextActive
                            : styles.formOptionText
                        }
                      >
                        {option.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </View>

            <View style={styles.formSectionRow}>
              <View style={styles.formColumnWide}>
                <Text style={styles.formLabel}>תאריך לידה</Text>
                <TextInput
                  value={formState.birthDate}
                  onChangeText={(value) =>
                    setFormState((prev) => ({ ...prev, birthDate: value }))
                  }
                  placeholder="DD-MM-YYYY"
                  placeholderTextColor="#888"
                  style={styles.formInput}
                  textAlign="right"
                />
              </View>
              <View style={styles.formColumnWide}>
                <Text style={styles.formLabel}>בית ספר</Text>
                <TextInput
                  value={formState.school}
                  onChangeText={(value) =>
                    setFormState((prev) => ({ ...prev, school: value }))
                  }
                  placeholder="בית ספר"
                  placeholderTextColor="#888"
                  style={styles.formInput}
                  textAlign="right"
                />
              </View>
            </View>

            <View style={styles.formSectionRow}>
              <View style={styles.formColumnWide}>
                <Text style={styles.formLabel}>עיר</Text>
                <TextInput
                  value={formState.city}
                  onChangeText={(value) =>
                    setFormState((prev) => ({ ...prev, city: value }))
                  }
                  placeholder="עיר"
                  placeholderTextColor="#888"
                  style={styles.formInput}
                  textAlign="right"
                />
              </View>
              <View style={styles.formColumnWide}>
                <Text style={styles.formLabel}>קבוצה</Text>
                <View style={styles.formOptionRow}>
                  {([
                    { label: "ניסוי", value: "trial" },
                    { label: "ביקורת", value: "control" },
                  ] as Array<{ label: string; value: "trial" | "control" }>).map((option) => (
                    <TouchableOpacity
                      key={option.label}
                      onPress={() =>
                        setFormState((prev) => ({
                          ...prev,
                          group: option.value,
                        }))
                      }
                      style={[
                        styles.formOption,
                        formState.group === option.value &&
                          styles.formOptionActive,
                      ]}
                    >
                      <Text
                        style={
                          formState.group === option.value
                            ? styles.formOptionTextActive
                            : styles.formOptionText
                        }
                      >
                        {option.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </View>

            <Text style={styles.formLabel}>אבחנה (בחירה אחת או יותר)</Text>
            <View style={styles.formOptionGrid}>
              {DIAGNOSIS_OPTIONS.map((diagnosis) => (
                <TouchableOpacity
                  key={diagnosis}
                  onPress={() => handleToggleDiagnosis(diagnosis)}
                  style={[
                    styles.formCheckbox,
                    formState.diagnoses.includes(diagnosis) &&
                      styles.formCheckboxActive,
                  ]}
                >
                  <Text
                    style={
                      formState.diagnoses.includes(diagnosis)
                        ? styles.formCheckboxTextActive
                        : styles.formCheckboxText
                    }
                  >
                    {diagnosis}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.formLabel}>טיפול תרופתי</Text>
            <View style={styles.formOptionRow}>
              {[
                { label: "כן", value: true },
                { label: "לא", value: false },
              ].map((option) => (
                <TouchableOpacity
                  key={option.label}
                  onPress={() =>
                    setFormState((prev) => ({
                      ...prev,
                      treatment: option.value,
                    }))
                  }
                  style={[
                    styles.formOption,
                    formState.treatment === option.value &&
                      styles.formOptionActive,
                  ]}
                >
                  <Text
                    style={
                      formState.treatment === option.value
                        ? styles.formOptionTextActive
                        : styles.formOptionText
                    }
                  >
                    {option.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.formLabel}>מצב סוציו-אקונומי (1-4)</Text>
            <View style={styles.formOptionRow}>
              {["1", "2", "3", "4"].map((option) => (
                <TouchableOpacity
                  key={option}
                  onPress={() =>
                    setFormState((prev) => ({
                      ...prev,
                      sas: option as "1" | "2" | "3" | "4",
                    }))
                  }
                  style={[
                    styles.formOption,
                    formState.sas === option && styles.formOptionActive,
                  ]}
                >
                  <Text
                    style={
                      formState.sas === option
                        ? styles.formOptionTextActive
                        : styles.formOptionText
                    }
                  >
                    {option}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.formActions}>
              {formError ? (
                <Text style={styles.formErrorText}>{formError}</Text>
              ) : null}
              <TouchableOpacity
                style={[styles.formButton, styles.formButtonCancel]}
                onPress={() => {
                  setIsCreating(false);
                  setEditingPathParticipantId(null);
                  setEditingSourceParticipant(null);
                  setFormError("");
                  setFormState(initialFormState);
                }}
              >
                <Text style={[styles.formButtonText, styles.formCancelText]}>
                  ביטול
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.formButton, styles.formButtonSave]}
                onPress={() => void handleSaveParticipant()}
                disabled={isSaving}
              >
                <Text style={[styles.formButtonText, styles.formSaveText]}>
                  {isSaving ? "שומר..." : "שמירה"}
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        ) : (
          <>
            <View style={styles.tableHeader}>
              <Text style={[styles.headerCell, styles.actionHeaderCell]}>
                פעולות
              </Text>
              <Text style={[styles.headerCell, styles.serialCell]}>
                סידורי משתתף
              </Text>
              <Text style={[styles.headerCell, styles.idCell]}>מזהה משתתף</Text>
              <Text style={[styles.headerCell, styles.nameCell]}>שם משתתף</Text>
              <Text style={[styles.headerCell, styles.groupCell]}>קבוצה</Text>
              <Text style={[styles.headerCell, styles.institutionCell]}>
                מזהה מוסד + בית ספר
              </Text>
              <Text style={[styles.headerCell, styles.cityCell]}>ישוב</Text>
              <Text style={[styles.headerCell, styles.genderCell]}>מגדר</Text>
              <Text style={[styles.headerCell, styles.ageCell]}>גיל</Text>
              <Text style={[styles.headerCell, styles.diagnosisCell]}>
                אבחנה
              </Text>
              <Text style={[styles.headerCell, styles.sasCell]}>
                מצב סוציו-אקונומי
              </Text>
              <Text style={[styles.headerCell, styles.dateCell]}>
                תאריך הקמה
              </Text>
              <Text style={[styles.headerCell, styles.statusCell]}>סטטוס</Text>
            </View>

            <FlatList
              data={filtered}
              keyExtractor={(item) => item.id}
              renderItem={renderRow}
              style={styles.list}
            />
          </>
        )}
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#fff" },
  content: { flex: 1, padding: 16, backgroundColor: "#fff" },
  actionBar: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  searchWrap: { width: 260, marginRight: 12 },
  searchInput: {
    height: 40,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#ccc",
    paddingHorizontal: 10,
    textAlign: "right",
    backgroundColor: "#fff",
  },
  createButton: {
    backgroundColor: "#2563EB",
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 8,
  },
  createButtonText: { color: "#fff", fontWeight: "700" },
  formWrap: {
    backgroundColor: "#f9fafb",
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e5e7eb",
  },
  formSectionRow: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 12,
  },
  formColumnWide: {
    flex: 1,
    minWidth: 150,
  },
  formLabel: {
    marginBottom: 4,
    fontWeight: "600",
    color: "#1f2937",
  },
  formInput: {
    height: 42,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#cbd5f5",
    paddingHorizontal: 10,
    backgroundColor: "#fff",
    textAlign: "right",
  },
  formOptionRow: {
    flexDirection: "row-reverse",
    gap: 8,
    flexWrap: "wrap",
  },
  formOptionGrid: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    gap: 8,
    marginVertical: 12,
  },
  formOption: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#94a3b8",
    backgroundColor: "#fff",
  },
  formOptionActive: {
    backgroundColor: "#2563eb",
    borderColor: "#2563eb",
  },
  formOptionText: {
    color: "#1f2937",
    fontWeight: "600",
  },
  formOptionTextActive: {
    color: "#fff",
    fontWeight: "600",
  },
  formCheckbox: {
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: "#9ca3af",
    backgroundColor: "#fff",
  },
  formCheckboxActive: {
    borderColor: "#2563eb",
    backgroundColor: "#2563eb",
  },
  formCheckboxText: {
    color: "#1f2937",
  },
  formCheckboxTextActive: {
    color: "#fff",
  },
  formActions: {
    flexDirection: "row-reverse",
    gap: 12,
    justifyContent: "flex-end",
    marginTop: 12,
    alignItems: "center",
  },
  formErrorText: {
    color: "#dc2626",
    fontWeight: "600",
    marginLeft: 8,
  },
  formButton: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
  },
  formButtonCancel: {
    borderWidth: 1,
    borderColor: "#9ca3af",
    backgroundColor: "#dc2626",
  },
  formButtonSave: {
    backgroundColor: "#16a34a",
  },
  formButtonText: {
    fontWeight: "700",
    textAlign: "center",
  },
  formSaveText: {
    color: "#fff",
  },
  formCancelText: {
    color: "#fff",
  },
  tableHeader: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: "#999",
    backgroundColor: "#f3f6f9",
  },
  headerCell: {
    fontWeight: "700",
    fontSize: 12,
    paddingVertical: 10,
    paddingHorizontal: 6,
    textAlign: "right",
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: "#999",
  },
  actionHeaderCell: {
    width: 80,
  },
  actionsCell: {
    width: 80,
    flexDirection: "row-reverse",
    justifyContent: "center",
    alignItems: "center",
  },
  row: {
    flexDirection: "row-reverse",
    borderBottomWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: "#999",
  },
  cell: {
    fontSize: 13,
    paddingVertical: 10,
    paddingHorizontal: 6,
    textAlign: "right",
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: "#999",
  },
  actionButton: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  actionButtonText: {
    color: "#2563eb",
    fontSize: 18,
  },
  serialCell: { width: 80 },
  idCell: { width: 90 },
  nameCell: { flex: 1 },
  groupCell: { width: 90 },
  institutionCell: { width: 150 },
  cityCell: { width: 110 },
  genderCell: { width: 80 },
  ageCell: { width: 60 },
  diagnosisCell: { width: 120 },
  sasCell: { width: 130 },
  dateCell: { width: 110 },
  statusCell: { width: 90 },
  list: { marginTop: 4 },
});

export default ManageParticipants;
