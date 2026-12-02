import { Image } from "expo-image";
import { useProjects } from "@/features/projects/projects-store";
import { useAuroraTheme } from "@/features/aurora/use-aurora-theme";
import { ListGroup, Separator } from "heroui-native";
import { useState } from "react";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { type Project } from "@/features/projects/projects-constants";

const PROJECT_COLORS = [
  "#ef4444",
  "#f97316",
  "#f59e0b",
  "#eab308",
  "#22c55e",
  "#84cc16",
  "#06b6d4",
  "#3b82f6",
  "#6366f1",
  "#a855f7",
  "#ec4899",
  "#f43f5e",
  "#0ea5e9",
  "#636366",
];

const PROJECT_ICONS = [
  "briefcase.fill",
  "book.fill",
  "figure.run",
  "dumbbell",
  "paintbrush.fill",
  "lightbulb.fill",
  "house.fill",
  "moon.stars.fill",
  "heart.fill",
  "star.fill",
  "cart.fill",
  "camera.fill",
  "music.note",
  "gamecontroller.fill",
  "laptopcomputer",
  "film",
  "pencil",
  "doc.fill",
];

const styles = StyleSheet.create({
  badgeSmall: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  iconSm: { width: 16, height: 16 },
  iconMd: { width: 20, height: 20 },
  iconLg: { width: 30, height: 30 },
  previewBadge: {
    width: 64,
    height: 64,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  colorSwatch: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  colorSwatchSelected: {
    borderWidth: 3,
    borderColor: "#fff",
  },
  iconCell: {
    width: 44,
    height: 44,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  iconCellSelected: {
    borderWidth: 2,
    borderColor: "#fff",
  },
});

export default function ProjectsScreen() {
  const theme = useAuroraTheme();
  const { projects, addProject, updateProject, removeProject } = useProjects();

  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [name, setName] = useState("");
  const [selectedColor, setSelectedColor] = useState(PROJECT_COLORS[0]);
  const [selectedIcon, setSelectedIcon] = useState(PROJECT_ICONS[0]);

  function openAdd() {
    setEditing(null);
    setName("");
    setSelectedColor(PROJECT_COLORS[0]);
    setSelectedIcon(PROJECT_ICONS[0]);
    setModalVisible(true);
  }

  function openEdit(project: Project) {
    setEditing(project);
    setName(project.name);
    setSelectedColor(project.color);
    setSelectedIcon(project.icon);
    setModalVisible(true);
  }

  function save() {
    if (!name.trim()) return;
    if (editing) {
      updateProject(editing.id, {
        name: name.trim(),
        color: selectedColor,
        icon: selectedIcon,
      });
    } else {
      addProject({ name: name.trim(), color: selectedColor, icon: selectedIcon });
    }
    setModalVisible(false);
  }

  function remove(id: string) {
    Alert.alert("Delete Project", "This action cannot be undone.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => removeProject(id) },
    ]);
  }

  return (
    <>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        className="flex-1"
        style={{ backgroundColor: theme.modalSheet }}
        contentContainerClassName="px-5 pb-10"
      >
        <View className="flex-row items-center justify-between mt-8 mb-8">
          <Text className="text-white text-4xl font-bold">Projects</Text>
          <TouchableOpacity
            onPress={openAdd}
            className="w-10 h-10 rounded-full items-center justify-center"
            style={{ backgroundColor: theme.card }}
          >
            <Image source="sf:plus" style={styles.iconSm} tintColor="#fff" />
          </TouchableOpacity>
        </View>

        {projects.length === 0 ? (
          <Text className="text-neutral-500 text-center mt-10">
            No projects yet. Tap + to add one.
          </Text>
        ) : (
          <ListGroup className={theme.listGroupClassName}>
            {projects.map((project, index) => (
              <View key={project.id}>
                {index > 0 && <Separator className="mx-4" />}
                <ListGroup.Item onPress={() => openEdit(project)}>
                  <ListGroup.ItemPrefix>
                    <View
                      style={[
                        styles.badgeSmall,
                        { backgroundColor: project.color },
                      ]}
                    >
                      <Image
                        source={`sf:${project.icon}`}
                        style={styles.iconSm}
                        tintColor="#fff"
                      />
                    </View>
                  </ListGroup.ItemPrefix>
                  <ListGroup.ItemContent>
                    <ListGroup.ItemTitle>{project.name}</ListGroup.ItemTitle>
                  </ListGroup.ItemContent>
                  <ListGroup.ItemSuffix>
                    <TouchableOpacity
                      onPress={() => remove(project.id)}
                      className="p-2"
                    >
                      <Image
                        source="sf:trash"
                        style={styles.iconSm}
                        tintColor="#ef4444"
                      />
                    </TouchableOpacity>
                  </ListGroup.ItemSuffix>
                </ListGroup.Item>
              </View>
            ))}
          </ListGroup>
        )}
      </ScrollView>

      <Modal
        visible={modalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior="padding"
          className="flex-1 px-5 pt-6"
          style={{ backgroundColor: theme.modalSheet }}
        >
          <View className="flex-row items-center justify-between mb-6">
            <TouchableOpacity onPress={() => setModalVisible(false)}>
              <Text className="text-neutral-400 text-base">Cancel</Text>
            </TouchableOpacity>
            <Text className="text-white text-base font-semibold">
              {editing ? "Edit Project" : "New Project"}
            </Text>
            <TouchableOpacity onPress={save}>
              <Text className="text-blue-500 text-base font-semibold">Save</Text>
            </TouchableOpacity>
          </View>

          <View className="items-center mb-7">
            <View
              style={[styles.previewBadge, { backgroundColor: selectedColor }]}
            >
              <Image
                source={`sf:${selectedIcon}`}
                style={styles.iconLg}
                tintColor="#fff"
              />
            </View>
            <Text
              className={`text-base font-semibold ${name.trim() ? "text-white" : "text-neutral-500"}`}
            >
              {name.trim() || "Project Name"}
            </Text>
          </View>

          <Text className="text-xs text-neutral-500 uppercase tracking-widest mb-2 ml-1">
            Name
          </Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Project name"
            placeholderTextColor="#636366"
            autoFocus
            className="text-white px-4 py-3 rounded-xl text-base mb-6"
            style={{ backgroundColor: theme.card }}
          />

          <Text className="text-xs text-neutral-500 uppercase tracking-widest mb-3 ml-1">
            Color
          </Text>
          <View className="flex-row flex-wrap gap-3 mb-6 justify-center">
            {PROJECT_COLORS.map((color) => (
              <TouchableOpacity
                key={color}
                onPress={() => setSelectedColor(color)}
                style={[
                  styles.colorSwatch,
                  { backgroundColor: color },
                  selectedColor === color && styles.colorSwatchSelected,
                ]}
              />
            ))}
          </View>

          <Text className="text-xs text-neutral-500 uppercase tracking-widest mb-3 ml-1">
            Icon
          </Text>
          <View className="flex-row flex-wrap gap-3 justify-center">
            {PROJECT_ICONS.map((icon) => (
              <TouchableOpacity
                key={icon}
                onPress={() => setSelectedIcon(icon)}
                style={[
                  styles.iconCell,
                  {
                    backgroundColor:
                      selectedIcon === icon ? selectedColor : theme.card,
                  },
                  selectedIcon === icon && styles.iconCellSelected,
                ]}
              >
                <Image
                  source={`sf:${icon}`}
                  style={styles.iconMd}
                  tintColor={selectedIcon === icon ? "#fff" : "#636366"}
                />
              </TouchableOpacity>
            ))}
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}
