import React, { useMemo, useState } from "react";
import {
    FlatList,
    SafeAreaView,
    ScrollView,
    Text,
    TextInput,
    TouchableOpacity,
    View,
    Alert,
} from "react-native";
import { User } from "../../packages/types";
import { AppHeader } from "./DashboardLayout";
import { manageSystemUsersStyles } from '../styles/components/manageSystemUsers';

type SystemUser = User;

export const ManageSystemUsers: React.FC<{
  onBack?: () => void;
  user: User;
  users: User[];
  onCreateSystemUser: (body: {
    id: string;
    firstName: string;
    lastName: string;
    role: string;
    mobile: string;
    email: string;
    status: string;
    type?: string;
  }) => Promise<User>;
  onDeleteSystemUser: (pathUserId: string) => Promise<void>;
  onUpdateSystemUser: (
    pathUserId: string,
    body: {
      id: string;
      firstName: string;
      lastName: string;
      role: string;
      mobile: string;
      email: string;
      status: string;
      type?: string;
    },
  ) => Promise<User>;
}> = ({
  onBack,
  user,
  users,
  onCreateSystemUser,
  onDeleteSystemUser,
  onUpdateSystemUser,
}) => {
  const [query, setQuery] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [editingPathUserId, setEditingPathUserId] = useState<string | null>(
    null,
  );
  const [newUser, setNewUser] = useState({
    participantId: "",
    firstName: "",
    lastName: "",
    role: "researcher",
    phone: "",
    email: "",
    status: "active",
  });

  const roleOptions = [
    { key: "researcher", label: "חוקר" },
    { key: "teacher", label: "מורה" },
  ];
  const statusOptions = [
    { key: "active", label: "פעיל" },
    { key: "inactive", label: "לא פעיל" },
  ];

  const now = useMemo(() => new Date(), []);
  const formattedNow = now.toLocaleString("he-IL", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) {
      return users;
    }
    return users.filter((item) => {
      const name = `${item.firstName} ${item.lastName}`.toLowerCase();
      const email = (item.email ?? "").toLowerCase();
      const id = (item.id ?? "").toLowerCase();
      return name.includes(term) || email.includes(term) || id.includes(term);
    });
  }, [query, users]);

  const openFormForItem = (item?: SystemUser) => {
    setFormError("");
    setEditingPathUserId(item?.id ? String(item.id) : null);
    setNewUser({
      participantId: item?.participantId ?? item?.id ?? "",
      firstName: item?.firstName ?? "",
      lastName: item?.lastName ?? "",
      role: item?.type ?? "researcher",
      phone: item?.mobileNumber ?? "",
      email: item?.email ?? "",
      status: `${item?.status ?? "active"}`.toLowerCase(),
    });
    setIsCreating(true);
  };

  const handleSave = async () => {
    try {
      setIsSaving(true);
      setFormError("");

      const roleNormalized =
        newUser.role === "researcher"
          ? "Researcher"
          : newUser.role === "admin"
            ? "Admin"
            : "Teacher";
      const statusNormalized =
        newUser.status === "active" ? "Active" : "Inactive";

      const payload = {
        id: String(newUser.participantId || "").trim(),
        firstName: String(newUser.firstName || "").trim(),
        lastName: String(newUser.lastName || "").trim(),
        role: roleNormalized,
        mobile: String(newUser.phone || "").trim(),
        email: String(newUser.email || "").trim(),
        status: statusNormalized,
        type: String(newUser.role || "researcher")
          .trim()
          .toLowerCase(),
      };

      if (editingPathUserId) {
        await onUpdateSystemUser(editingPathUserId, payload);
      } else {
        const createdUser = await onCreateSystemUser(payload);
        // Show the generated password directly to the admin in the UI.
        if (createdUser.password) {
          Alert.alert("משתמש הוקם בהצלחה", `הסיסמה הזמנית שנוצרה היא: ${createdUser.password}\nאנא שמור סיסמה זו ומסור אותה למשתמש.`);
        }
      }

      setIsCreating(false);
      setEditingPathUserId(null);
      setFormError("");
    } catch (error: any) {
      setFormError(error?.message || "שמירה נכשלה");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (pathUserId: string) => {
    try {
      setFormError("");
      await onDeleteSystemUser(pathUserId);
    } catch (error: any) {
      setFormError(error?.message || "מחיקה נכשלה");
    }
  };

  const renderRow = ({ item }: { item: SystemUser }) => {
    const isCurrentResearcher =
      user.type === "researcher" && String(item.id) === String(user.id);

    return (
      <View style={styles.row}>
        <View style={styles.actionsCell}>
          {!isCurrentResearcher && (
            <>
              <TouchableOpacity
                style={styles.iconButton}
                onPress={() => void handleDelete(String(item.id))}
              >
                <Text style={styles.icon}>🗑️</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.iconButton}
                onPress={() => openFormForItem(item)}
              >
                <Text style={styles.icon}>✏️</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
        <Text style={[styles.cell, styles.idCell]}>{item.id}</Text>
        <Text style={[styles.cell, styles.nameCell]}>
          {item.firstName} {item.lastName}
        </Text>
        <Text style={[styles.cell, styles.roleCell]}>{item.type}</Text>
        <Text style={[styles.cell, styles.phoneCell]}>
          {item.mobileNumber || "-"}
        </Text>
        <Text style={[styles.cell, styles.emailCell]}>{item.email || "-"}</Text>
        <Text style={[styles.cell, styles.dateCell]}>
          {item.createdAt || "-"}
        </Text>
        <Text style={[styles.cell, styles.statusCell]}>{item.status || "-"}</Text>
      </View>
    );
  };

  const headerTitle = isCreating ? "עדכון פרטי משתמש" : "ניהול משתמשים";

  return (
    <SafeAreaView style={styles.safeArea}>
      <AppHeader
        title={headerTitle}
        user={user}
        roleLabel="חוקר"
        roleIconSymbol={"🔍"}
        backgroundColor="#2563EB"
        onHome={() => onBack?.()}
        onBack={() => onBack?.()}
      />
      <View style={styles.contentWrap}>
        <View style={styles.datetimeWrap}>
          <Text style={styles.datetime}>{formattedNow}</Text>
        </View>

        <View style={styles.breadcrumbs}>
          <Text style={styles.crumb}>כניסה לממשק לחוקר &gt; </Text>
          <Text style={[styles.crumb, styles.crumbActive]}>ניהול משתמשים</Text>
        </View>

        {!isCreating && (
          <View style={styles.actionBar}>
            <View style={styles.searchWrap}>
              <TextInput
                placeholder="חיפוש לפי שם"
                placeholderTextColor="#888"
                value={query}
                onChangeText={setQuery}
                style={styles.searchInput}
              />
            </View>
            <TouchableOpacity
              style={styles.createButton}
              onPress={() => openFormForItem()}
            >
              <Text style={styles.createButtonText}>הקמת משתמש חדש</Text>
            </TouchableOpacity>
          </View>
        )}

        {isCreating ? (
          <ScrollView
            contentContainerStyle={styles.formWrap}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={styles.formLabel}>מזהה מתאמן</Text>
            <TextInput
              value={newUser.participantId}
              onChangeText={(text) =>
                setNewUser((prev) => ({ ...prev, participantId: text }))
              }
              placeholder="הקלד מזהה"
              style={styles.formInput}
              textAlign="right"
            />

            <View style={styles.formRow}>
              <View style={styles.formColumn}>
                <Text style={styles.formLabel}>שם פרטי</Text>
                <TextInput
                  value={newUser.firstName}
                  onChangeText={(text) =>
                    setNewUser((prev) => ({ ...prev, firstName: text }))
                  }
                  placeholder="שם פרטי"
                  style={styles.formInput}
                  textAlign="right"
                />
              </View>
              <View style={styles.formColumn}>
                <Text style={styles.formLabel}>שם משפחה</Text>
                <TextInput
                  value={newUser.lastName}
                  onChangeText={(text) =>
                    setNewUser((prev) => ({ ...prev, lastName: text }))
                  }
                  placeholder="שם משפחה"
                  style={styles.formInput}
                  textAlign="right"
                />
              </View>
            </View>

            <Text style={styles.formLabel}>תפקיד</Text>
            <View style={styles.formPickerRow}>
              {roleOptions.map((option) => (
                <TouchableOpacity
                  key={option.key}
                  onPress={() =>
                    setNewUser((prev) => ({ ...prev, role: option.key }))
                  }
                  style={[
                    styles.formOption,
                    newUser.role === option.key && styles.formOptionActive,
                  ]}
                >
                  <Text
                    style={
                      newUser.role === option.key
                        ? styles.formOptionTextActive
                        : styles.formOptionText
                    }
                  >
                    {option.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.formLabel}>מספר נייד</Text>
            <TextInput
              value={newUser.phone}
              onChangeText={(text) =>
                setNewUser((prev) => ({ ...prev, phone: text }))
              }
              placeholder="05X-XXXXXXX"
              style={styles.formInput}
              keyboardType="phone-pad"
              textAlign="right"
            />

            <Text style={styles.formLabel}>דוא"ל</Text>
            <TextInput
              value={newUser.email}
              onChangeText={(text) =>
                setNewUser((prev) => ({ ...prev, email: text }))
              }
              placeholder="example@mail.com"
              style={styles.formInput}
              keyboardType="email-address"
              textAlign="right"
            />

            <Text style={styles.formLabel}>סטטוס משתמש</Text>
            <View style={styles.formPickerRow}>
              {statusOptions.map((option) => (
                <TouchableOpacity
                  key={option.key}
                  onPress={() =>
                    setNewUser((prev) => ({ ...prev, status: option.key }))
                  }
                  style={[
                    styles.formOption,
                    newUser.status === option.key && styles.formOptionActive,
                  ]}
                >
                  <Text
                    style={
                      newUser.status === option.key
                        ? styles.formOptionTextActive
                        : styles.formOptionText
                    }
                  >
                    {option.label}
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
                  setEditingPathUserId(null);
                  setFormError("");
                }}
              >
                <Text style={[styles.formButtonText, styles.formCancelText]}>
                  ביטול
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.formButton, styles.formButtonSave]}
                onPress={() => void handleSave()}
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
              <Text style={[styles.th, styles.actionsCell]}>פעולות</Text>
              <Text style={[styles.th, styles.idCell]}>מזהה משתמש</Text>
              <Text style={[styles.th, styles.nameCell]}>שם משתמש</Text>
              <Text style={[styles.th, styles.roleCell]}>תפקיד</Text>
              <Text style={[styles.th, styles.phoneCell]}>נייד</Text>
              <Text style={[styles.th, styles.emailCell]}>דואר אלקטרוני</Text>
              <Text style={[styles.th, styles.dateCell]}>תאריך הקמה</Text>
              <Text style={[styles.th, styles.statusCell]}>סטטוס משתמש</Text>
            </View>
            <FlatList
              data={filtered}
              keyExtractor={(i) => i.id}
              renderItem={renderRow}
              style={styles.tableBody}
            />
          </>
        )}
      </View>
    </SafeAreaView>
  );
};

const styles = manageSystemUsersStyles;

export default ManageSystemUsers;
