import React, {
  useEffect,
  useState,
} from "react";

import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Alert,
  Modal,
  KeyboardAvoidingView,
  Platform,
  TouchableWithoutFeedback,
  Keyboard,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import {
  doc,
  onSnapshot,
  updateDoc,
} from "firebase/firestore";

import { db } from "../services/firebase";
import { useAuth } from "../context/AuthContext";

const COLORS = {
  blue: "#2563EB",
  sky: "#0EA5E9",
  orange: "#F59E0B",
  green: "#16A34A",
  dark: "#111827",
  gray: "#64748B",
  light: "#F8FAFC",
  border: "#E5E7EB",
};

export default function PlanScreen({
  route,
  navigation,
}) {
  const { user } = useAuth();

  const { tripId, title = "Plan" } =
    route.params || {};

  const [tripData, setTripData] =
    useState(null);

  const [activeTab, setActiveTab] =
    useState("itinerary");

  const [modalVisible, setModalVisible] =
    useState(false);

  const [noteModalVisible, setNoteModalVisible] =
    useState(false);

  const [day, setDay] =
    useState("Day 1");

  const [hour, setHour] =
    useState("09");

  const [minute, setMinute] =
    useState("00");

  const [period, setPeriod] =
    useState("AM");

  const [place, setPlace] =
    useState("");

  const [planNote, setPlanNote] =
    useState("");

  const [memberNote, setMemberNote] =
    useState("");

  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, "trips", tripId),
      (snapshot) => {
        if (!snapshot.exists()) return;
        setTripData(snapshot.data());
      }
    );

    return unsub;
  }, [tripId]);

  const isAdmin =
    tripData?.userId === user?.uid;

  const itinerary =
    tripData?.itinerary || [];

  const planNotes =
    tripData?.planNotes || [];

  const groupedPlans =
    itinerary.reduce((acc, item) => {
      if (!acc[item.day]) {
        acc[item.day] = [];
      }

      acc[item.day].push(item);

      acc[item.day].sort((a, b) => {
        return (
          Number(a.sortTime || 0) -
          Number(b.sortTime || 0)
        );
      });

      return acc;
    }, {});

  const dayOptions = [
    "Day 1",
    "Day 2",
    "Day 3",
    "Day 4",
    "Day 5",
  ];

  const hourOptions = [
    "01",
    "02",
    "03",
    "04",
    "05",
    "06",
    "07",
    "08",
    "09",
    "10",
    "11",
    "12",
  ];

  const minuteOptions = [
    "00",
    "15",
    "30",
    "45",
  ];

  const getSortTime = () => {
    let numericHour =
      Number(hour);

    if (
      period === "PM" &&
      numericHour !== 12
    ) {
      numericHour += 12;
    }

    if (
      period === "AM" &&
      numericHour === 12
    ) {
      numericHour = 0;
    }

    return numericHour * 60 + Number(minute);
  };

  const addPlan = async () => {
    if (!isAdmin) {
      Alert.alert(
        "Not Allowed",
        "Only admin can add itinerary."
      );
      return;
    }

    if (!place.trim()) {
      Alert.alert(
        "Missing Place",
        "Please enter where you want to go."
      );
      return;
    }

    const finalTime =
      `${hour}:${minute} ${period}`;

    const newPlan = {
      id: `${Date.now()}-${user.uid}`,
      day,
      time: finalTime,
      sortTime: getSortTime(),
      place: place.trim(),
      note: planNote.trim(),
      createdAt: new Date().toISOString(),
      createdBy: user.uid,
    };

    await updateDoc(
      doc(db, "trips", tripId),
      {
        itinerary: [
          ...itinerary,
          newPlan,
        ],
      }
    );

    setDay("Day 1");
    setHour("09");
    setMinute("00");
    setPeriod("AM");
    setPlace("");
    setPlanNote("");
    setModalVisible(false);
  };

  const addMemberNote = async () => {
    if (!memberNote.trim()) {
      Alert.alert(
        "Empty Note",
        "Please write your remark or doubt."
      );
      return;
    }

    const newNote = {
      id: `${Date.now()}-${user.uid}`,
      text: memberNote.trim(),
      createdAt: new Date().toISOString(),
      createdBy: user.uid,
      createdByName:
        user?.displayName ||
        user?.email ||
        "Member",
    };

    await updateDoc(
      doc(db, "trips", tripId),
      {
        planNotes: [
          newNote,
          ...planNotes,
        ],
      }
    );

    setMemberNote("");
    setNoteModalVisible(false);
  };

  const deletePlan = async (id) => {
    if (!isAdmin) return;

    Alert.alert(
      "Delete Plan",
      "Remove this itinerary item?",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            const updated =
              itinerary.filter(
                (item) => item.id !== id
              );

            await updateDoc(
              doc(db, "trips", tripId),
              {
                itinerary: updated,
              }
            );
          },
        },
      ]
    );
  };

  const deleteNote = async (id, createdBy) => {
    if (
      !isAdmin &&
      createdBy !== user?.uid
    ) {
      return;
    }

    Alert.alert(
      "Delete Note",
      "Remove this note?",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            const updated =
              planNotes.filter(
                (item) => item.id !== id
              );

            await updateDoc(
              doc(db, "trips", tripId),
              {
                planNotes: updated,
              }
            );
          },
        },
      ]
    );
  };

  const Chip = ({
    label,
    active,
    onPress,
  }) => (
    <TouchableOpacity
      onPress={onPress}
      style={{
        backgroundColor: active
          ? COLORS.blue
          : "#EFF6FF",
        paddingHorizontal: 16,
        paddingVertical: 9,
        borderRadius: 22,
        marginRight: 8,
        marginBottom: 8,
        borderWidth: 1,
        borderColor: active
          ? COLORS.blue
          : "#BFDBFE",
      }}
    >
      <Text
        style={{
          color: active
            ? "#fff"
            : COLORS.blue,
          fontWeight: "900",
          fontSize: 13,
        }}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );

  const TabButton = ({
    label,
    value,
    icon,
  }) => {
    const active =
      activeTab === value;

    return (
      <TouchableOpacity
        onPress={() =>
          setActiveTab(value)
        }
        style={{
          flex: 1,
          backgroundColor: active
            ? COLORS.blue
            : "#EFF6FF",
          paddingVertical: 12,
          borderRadius: 24,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          marginRight:
            value === "itinerary" ? 10 : 0,
        }}
      >
        <Ionicons
          name={icon}
          size={17}
          color={
            active ? "#fff" : COLORS.blue
          }
        />

        <Text
          style={{
            color: active
              ? "#fff"
              : COLORS.blue,
            fontWeight: "900",
            marginLeft: 6,
          }}
        >
          {label}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView
      style={{
        flex: 1,
        backgroundColor: "#FFFFFF",
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          paddingHorizontal: 20,
          paddingVertical: 16,
        }}
      >
        <TouchableOpacity
          onPress={() =>
            navigation.goBack()
          }
        >
          <Ionicons
            name="chevron-back"
            size={28}
            color={COLORS.dark}
          />
        </TouchableOpacity>

        <View
          style={{
            marginLeft: 12,
            flex: 1,
          }}
        >
          <Text
            style={{
              fontSize: 26,
              fontWeight: "900",
              color: COLORS.dark,
            }}
          >
            Plan
          </Text>

          <Text
            numberOfLines={1}
            style={{
              color: COLORS.gray,
              fontWeight: "700",
              marginTop: 2,
            }}
          >
            {title}
          </Text>
        </View>
      </View>

      <View
        style={{
          flexDirection: "row",
          paddingHorizontal: 20,
          marginBottom: 22,
        }}
      >
        <TabButton
          label="Itinerary"
          value="itinerary"
          icon="map-outline"
        />

        <TabButton
          label="Notes"
          value="notes"
          icon="chatbubble-ellipses-outline"
        />
      </View>

      {activeTab === "itinerary" ? (
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            paddingHorizontal: 20,
            paddingBottom: 120,
          }}
        >
          {Object.keys(groupedPlans).length === 0 ? (
            <View
              style={{
                alignItems: "center",
                marginTop: 100,
              }}
            >
              <Ionicons
                name="map-outline"
                size={70}
                color="#CBD5E1"
              />

              <Text
                style={{
                  marginTop: 14,
                  fontSize: 18,
                  fontWeight: "900",
                  color: COLORS.gray,
                }}
              >
                No plan added yet
              </Text>

              <Text
                style={{
                  marginTop: 5,
                  color: "#94A3B8",
                  fontWeight: "700",
                }}
              >
                Admin can add itinerary
              </Text>
            </View>
          ) : (
            Object.keys(groupedPlans).map(
              (dayTitle) => (
                <View
                  key={dayTitle}
                  style={{
                    marginBottom: 28,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 16,
                      fontWeight: "900",
                      color: COLORS.dark,
                      marginBottom: 16,
                    }}
                  >
                    {dayTitle}
                  </Text>

                  {groupedPlans[dayTitle].map(
                    (item, index) => (
                      <TouchableOpacity
                        key={item.id}
                        activeOpacity={0.8}
                        onLongPress={() =>
                          deletePlan(item.id)
                        }
                        style={{
                          flexDirection: "row",
                          minHeight: 76,
                        }}
                      >
                        <View
                          style={{
                            width: 74,
                            alignItems: "flex-start",
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 12,
                              color: COLORS.gray,
                              fontWeight: "900",
                            }}
                          >
                            {item.time}
                          </Text>
                        </View>

                        <View
                          style={{
                            width: 24,
                            alignItems: "center",
                          }}
                        >
                          <View
                            style={{
                              width: 12,
                              height: 12,
                              borderRadius: 6,
                              backgroundColor:
                                COLORS.orange,
                              borderWidth: 2,
                              borderColor:
                                "#FED7AA",
                              marginTop: 2,
                            }}
                          />

                          {index !==
                            groupedPlans[dayTitle]
                              .length -
                              1 && (
                            <View
                              style={{
                                flex: 1,
                                width: 2,
                                backgroundColor:
                                  "#BFDBFE",
                                marginTop: 3,
                              }}
                            />
                          )}
                        </View>

                        <View
                          style={{
                            flex: 1,
                            paddingLeft: 12,
                            paddingBottom: 24,
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 15,
                              fontWeight: "900",
                              color: COLORS.dark,
                            }}
                          >
                            {item.place}
                          </Text>

                          {!!item.note && (
                            <Text
                              style={{
                                marginTop: 4,
                                fontSize: 13,
                                color: COLORS.gray,
                                fontWeight: "700",
                              }}
                            >
                              {item.note}
                            </Text>
                          )}
                        </View>
                      </TouchableOpacity>
                    )
                  )}
                </View>
              )
            )
          )}
        </ScrollView>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            paddingHorizontal: 20,
            paddingBottom: 120,
          }}
        >
          <View
            style={{
              backgroundColor: "#EFF6FF",
              borderRadius: 18,
              padding: 16,
              marginBottom: 18,
              borderWidth: 1,
              borderColor: "#BFDBFE",
            }}
          >
            <Text
              style={{
                color: COLORS.blue,
                fontWeight: "900",
                fontSize: 16,
              }}
            >
              Plan Notes
            </Text>

            <Text
              style={{
                color: COLORS.gray,
                fontWeight: "700",
                marginTop: 5,
                lineHeight: 20,
              }}
            >
              Members can add doubts, changes or remarks about the trip plan.
            </Text>
          </View>

          {planNotes.length === 0 ? (
            <View
              style={{
                alignItems: "center",
                marginTop: 80,
              }}
            >
              <Ionicons
                name="chatbubble-ellipses-outline"
                size={70}
                color="#CBD5E1"
              />

              <Text
                style={{
                  marginTop: 14,
                  fontSize: 18,
                  fontWeight: "900",
                  color: COLORS.gray,
                }}
              >
                No notes yet
              </Text>

              <Text
                style={{
                  marginTop: 5,
                  color: "#94A3B8",
                  fontWeight: "700",
                }}
              >
                Add a remark or doubt
              </Text>
            </View>
          ) : (
            planNotes.map((item) => (
              <TouchableOpacity
                key={item.id}
                activeOpacity={0.85}
                onLongPress={() =>
                  deleteNote(
                    item.id,
                    item.createdBy
                  )
                }
                style={{
                  backgroundColor: "#fff",
                  borderRadius: 18,
                  padding: 16,
                  marginBottom: 12,
                  borderWidth: 1,
                  borderColor: COLORS.border,
                  shadowColor: "#000",
                  shadowOpacity: 0.04,
                  shadowRadius: 8,
                  shadowOffset: {
                    width: 0,
                    height: 3,
                  },
                  elevation: 2,
                }}
              >
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    marginBottom: 8,
                  }}
                >
                  <View
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 18,
                      backgroundColor: "#DBEAFE",
                      justifyContent: "center",
                      alignItems: "center",
                      marginRight: 10,
                    }}
                  >
                    <Ionicons
                      name="person"
                      size={18}
                      color={COLORS.blue}
                    />
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text
                      style={{
                        color: COLORS.dark,
                        fontWeight: "900",
                      }}
                    >
                      {item.createdBy === user?.uid
                        ? "You"
                        : item.createdByName ||
                          "Member"}
                    </Text>

                    <Text
                      style={{
                        color: "#94A3B8",
                        fontSize: 12,
                        fontWeight: "700",
                        marginTop: 2,
                      }}
                    >
                      {new Date(
                        item.createdAt
                      ).toLocaleString()}
                    </Text>
                  </View>
                </View>

                <Text
                  style={{
                    color: COLORS.gray,
                    fontWeight: "700",
                    lineHeight: 21,
                  }}
                >
                  {item.text}
                </Text>
              </TouchableOpacity>
            ))
          )}
        </ScrollView>
      )}

      {(activeTab === "itinerary" && isAdmin) ||
      activeTab === "notes" ? (
        <TouchableOpacity
          onPress={() =>
            activeTab === "itinerary"
              ? setModalVisible(true)
              : setNoteModalVisible(true)
          }
          style={{
            position: "absolute",
            right: 26,
            bottom: 34,
            width: 62,
            height: 62,
            borderRadius: 31,
            backgroundColor:
              activeTab === "itinerary"
                ? COLORS.blue
                : COLORS.orange,
            justifyContent: "center",
            alignItems: "center",
            shadowColor:
              activeTab === "itinerary"
                ? COLORS.blue
                : COLORS.orange,
            shadowOpacity: 0.35,
            shadowRadius: 12,
            shadowOffset: {
              width: 0,
              height: 6,
            },
            elevation: 8,
          }}
        >
          <Ionicons
            name="add"
            size={32}
            color="#fff"
          />
        </TouchableOpacity>
      ) : null}

      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        statusBarTranslucent
      >
        <KeyboardAvoidingView
          behavior={
            Platform.OS === "ios"
              ? "padding"
              : undefined
          }
          keyboardVerticalOffset={
            Platform.OS === "ios" ? 18 : 0
          }
          style={{
            flex: 1,
            backgroundColor:
              "rgba(0,0,0,0.35)",
            justifyContent: "flex-end",
          }}
        >
          <TouchableWithoutFeedback
            onPress={Keyboard.dismiss}
          >
            <View
              style={{
                backgroundColor: "#fff",
                borderTopLeftRadius: 26,
                borderTopRightRadius: 26,
                maxHeight: "88%",
              }}
            >
              <ScrollView
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{
                  padding: 22,
                  paddingBottom:
                    Platform.OS === "ios"
                      ? 34
                      : 22,
                }}
              >
                <Text
                  style={{
                    fontSize: 22,
                    fontWeight: "900",
                    color: COLORS.dark,
                    marginBottom: 16,
                  }}
                >
                  Add Itinerary
                </Text>

                <Text style={sectionLabel}>
                  Select Day
                </Text>

                <View
                  style={{
                    flexDirection: "row",
                    flexWrap: "wrap",
                    marginBottom: 8,
                  }}
                >
                  {dayOptions.map((item) => (
                    <Chip
                      key={item}
                      label={item}
                      active={day === item}
                      onPress={() =>
                        setDay(item)
                      }
                    />
                  ))}
                </View>

                <Text style={sectionLabel}>
                  Select Time
                </Text>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  style={{
                    marginBottom: 8,
                  }}
                >
                  {hourOptions.map((item) => (
                    <Chip
                      key={item}
                      label={item}
                      active={hour === item}
                      onPress={() =>
                        setHour(item)
                      }
                    />
                  ))}
                </ScrollView>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  style={{
                    marginBottom: 8,
                  }}
                >
                  {minuteOptions.map((item) => (
                    <Chip
                      key={item}
                      label={`:${item}`}
                      active={minute === item}
                      onPress={() =>
                        setMinute(item)
                      }
                    />
                  ))}
                </ScrollView>

                <View
                  style={{
                    flexDirection: "row",
                    marginBottom: 12,
                  }}
                >
                  <Chip
                    label="AM"
                    active={period === "AM"}
                    onPress={() =>
                      setPeriod("AM")
                    }
                  />

                  <Chip
                    label="PM"
                    active={period === "PM"}
                    onPress={() =>
                      setPeriod("PM")
                    }
                  />
                </View>

                <TextInput
                  placeholder="Place e.g. Calangute Beach"
                  value={place}
                  onChangeText={setPlace}
                  style={inputStyle}
                  placeholderTextColor="#94A3B8"
                />

                <TextInput
                  placeholder="Note e.g. Beach Visit"
                  value={planNote}
                  onChangeText={setPlanNote}
                  style={inputStyle}
                  placeholderTextColor="#94A3B8"
                />

                <TouchableOpacity
                  onPress={addPlan}
                  style={{
                    backgroundColor: COLORS.blue,
                    paddingVertical: 16,
                    borderRadius: 16,
                    alignItems: "center",
                    marginTop: 6,
                  }}
                >
                  <Text
                    style={{
                      color: "#fff",
                      fontWeight: "900",
                      fontSize: 16,
                    }}
                  >
                    Save Plan
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() =>
                    setModalVisible(false)
                  }
                  style={{
                    paddingVertical: 15,
                    alignItems: "center",
                  }}
                >
                  <Text
                    style={{
                      color: COLORS.gray,
                      fontWeight: "800",
                    }}
                  >
                    Cancel
                  </Text>
                </TouchableOpacity>
              </ScrollView>
            </View>
          </TouchableWithoutFeedback>
        </KeyboardAvoidingView>
      </Modal>

      <Modal
        visible={noteModalVisible}
        transparent
        animationType="fade"
        statusBarTranslucent
      >
        <KeyboardAvoidingView
          behavior={
            Platform.OS === "ios"
              ? "padding"
              : undefined
          }
          keyboardVerticalOffset={
            Platform.OS === "ios" ? 18 : 0
          }
          style={{
            flex: 1,
            backgroundColor:
              "rgba(0,0,0,0.35)",
            justifyContent: "flex-end",
          }}
        >
          <TouchableWithoutFeedback
            onPress={Keyboard.dismiss}
          >
            <View
              style={{
                backgroundColor: "#fff",
                borderTopLeftRadius: 26,
                borderTopRightRadius: 26,
                maxHeight: "88%",
              }}
            >
              <ScrollView
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{
                  padding: 22,
                  paddingBottom:
                    Platform.OS === "ios"
                      ? 34
                      : 22,
                }}
              >
                <Text
                  style={{
                    fontSize: 22,
                    fontWeight: "900",
                    color: COLORS.dark,
                    marginBottom: 8,
                  }}
                >
                  Add Note
                </Text>

                <Text
                  style={{
                    color: COLORS.gray,
                    fontWeight: "700",
                    lineHeight: 20,
                    marginBottom: 14,
                  }}
                >
                  Add your doubt, suggestion or change request for the itinerary.
                </Text>

                <TextInput
                  placeholder="Write your note..."
                  value={memberNote}
                  onChangeText={setMemberNote}
                  multiline
                  numberOfLines={4}
                  textAlignVertical="top"
                  style={[
                    inputStyle,
                    {
                      height: 120,
                    },
                  ]}
                  placeholderTextColor="#94A3B8"
                />

                <TouchableOpacity
                  onPress={addMemberNote}
                  style={{
                    backgroundColor: COLORS.orange,
                    paddingVertical: 16,
                    borderRadius: 16,
                    alignItems: "center",
                    marginTop: 6,
                  }}
                >
                  <Text
                    style={{
                      color: "#fff",
                      fontWeight: "900",
                      fontSize: 16,
                    }}
                  >
                    Save Note
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() =>
                    setNoteModalVisible(false)
                  }
                  style={{
                    paddingVertical: 15,
                    alignItems: "center",
                  }}
                >
                  <Text
                    style={{
                      color: COLORS.gray,
                      fontWeight: "800",
                    }}
                  >
                    Cancel
                  </Text>
                </TouchableOpacity>
              </ScrollView>
            </View>
          </TouchableWithoutFeedback>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const inputStyle = {
  backgroundColor: "#F8FAFC",
  borderWidth: 1,
  borderColor: "#E5E7EB",
  borderRadius: 14,
  paddingHorizontal: 14,
  paddingVertical: 13,
  marginBottom: 12,
  fontWeight: "700",
  color: "#111827",
};

const sectionLabel = {
  color: "#111827",
  fontWeight: "900",
  marginBottom: 10,
  marginTop: 4,
};