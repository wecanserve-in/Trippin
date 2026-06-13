import React from "react";
import {
  View,
  Text,
  Image,
  ImageBackground,
  TouchableOpacity,
  ScrollView,
  Alert,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import styles from "../styles/TripDetailsStyles";
import BottomNavbar from "../components/BottomNavbar";
import { useAuth } from "../context/AuthContext";

import {
  deleteDoc,
  doc,
  updateDoc,
  onSnapshot,
  collection,
} from "firebase/firestore";

import { db } from "../services/firebase";

export default function TripDetailsScreen({
  route,
  navigation,
}) {
  const { user } = useAuth();

  const [tripData, setTripData] =
    React.useState(null);

  const [userProfiles, setUserProfiles] =
    React.useState({});

  const {
    tripId,
    creatorId,
    title = "Trip",
    date = "",
    image,
    budget = 0,
    members = [],
  } = route.params || {};

  React.useEffect(() => {
    const unsub = onSnapshot(
      doc(db, "trips", tripId),
      async (snapshot) => {
        if (!snapshot.exists()) return;

        const data = snapshot.data();

        const now = new Date();
        const startDate = data.startDate
          ? new Date(data.startDate)
          : null;

        let shouldLockFinance = false;

        if (startDate) {
          const twoDaysBefore =
            new Date(startDate);

          twoDaysBefore.setDate(
            twoDaysBefore.getDate() - 2
          );

          shouldLockFinance =
            now >= twoDaysBefore;
        }

        if (
          shouldLockFinance &&
          (!data.financeLocked ||
            !data.paymentWindowOpen)
        ) {
          await updateDoc(
            doc(db, "trips", tripId),
            {
              financeLocked: true,
              paymentWindowOpen: true,
            }
          );
        }

        setTripData(data);
      }
    );

    return unsub;
  }, [tripId]);

  React.useEffect(() => {
    const unsub = onSnapshot(
      collection(db, "users"),
      (snapshot) => {
        const profiles = {};

        snapshot.docs.forEach((userDoc) => {
          const data = userDoc.data();
          const uid = data.uid || userDoc.id;

          profiles[uid] = {
            uid,
            username:
              data.username || "User",
            photoURL:
              data.photoURL || "",
          };
        });

        setUserProfiles(profiles);
      }
    );

    return unsub;
  }, []);

  const liveMembers =
    tripData?.members || members;

  const financeLocked =
    tripData?.financeLocked || false;

  const paymentWindowOpen =
    tripData?.paymentWindowOpen || false;

  const getMemberUid = (member) => {
    if (typeof member === "string") {
      return member;
    }

    return member?.uid;
  };

  const getMemberStatus = (member) => {
    if (typeof member === "string") {
      return "active";
    }

    return member?.status || "active";
  };

  const activeMembers =
    liveMembers.filter((member) => {
      const status =
        getMemberStatus(member);

      return (
        status !== "left" &&
        status !== "removed"
      );
    });

  const currentMember =
    liveMembers.find(
      (member) =>
        getMemberUid(member) === user?.uid
    );

  const isCurrentMemberActive =
    currentMember &&
    getMemberStatus(currentMember) ===
      "active";

  const totalMembers =
    activeMembers.length || 1;

  const visibleAvatars =
    activeMembers.slice(0, 3);

  const deleteTrip = () => {
    if (
      financeLocked ||
      paymentWindowOpen
    ) {
      Alert.alert(
        "Finance Locked",
        "Trip cannot be deleted after payment window opens."
      );
      return;
    }

    Alert.alert(
      "Delete Group",
      "Are you sure you want to delete this group?",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteDoc(
                doc(db, "trips", tripId)
              );

              navigation.navigate("Trips");
            } catch (e) {
              Alert.alert(
                "Error",
                e.message
              );
            }
          },
        },
      ]
    );
  };

  const leaveGroup = () => {
    if (
      financeLocked ||
      paymentWindowOpen
    ) {
      Alert.alert(
        "Finance Locked",
        "You cannot leave the group after payment window opens."
      );
      return;
    }

    if (!isCurrentMemberActive) {
      Alert.alert(
        "Already Left",
        "You are no longer an active member of this group."
      );
      return;
    }

    Alert.alert(
      "Leave Group",
      "Are you sure you want to leave this group?",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Leave",
          style: "destructive",
          onPress: async () => {
            try {
              const updatedMembers =
                liveMembers.map((member) => {
                  const memberUid =
                    getMemberUid(member);

                  if (
                    memberUid === user.uid
                  ) {
                    return {
                      ...(typeof member ===
                      "object"
                        ? member
                        : {}),
                      uid: user.uid,
                      status: "left",
                      leftAt:
                        new Date().toISOString(),
                    };
                  }

                  return member;
                });

              await updateDoc(
                doc(db, "trips", tripId),
                {
                  members: updatedMembers,
                }
              );

              Alert.alert(
                "Success",
                "You left the group."
              );

              navigation.navigate("Trips");
            } catch (e) {
              Alert.alert(
                "Error",
                e.message
              );
            }
          },
        },
      ]
    );
  };

  const renderAvatar = (
    member,
    index
  ) => {
    const uid =
      getMemberUid(member);

    const profile =
      userProfiles[uid];

    const photoURL =
      profile?.photoURL;

    if (photoURL) {
      return (
        <Image
          key={uid}
          source={{
            uri: photoURL,
          }}
          style={[
            styles.avatar,
            index !== 0 && {
              marginLeft: -12,
            },
          ]}
        />
      );
    }

    return (
      <View
        key={uid}
        style={[
          styles.avatar,
          {
            marginLeft:
              index !== 0 ? -12 : 0,
            backgroundColor: "#E5E7EB",
            justifyContent: "center",
            alignItems: "center",
            borderWidth: 2,
            borderColor: "#fff",
          },
        ]}
      >
        <Ionicons
          name="person"
          size={20}
          color="#64748B"
        />
      </View>
    );
  };

  const ActionButton = ({
    title,
    icon,
    onPress,
    fullWidth = false,
  }) => (
    <TouchableOpacity
      onPress={onPress}
      style={{
        flex: fullWidth ? 0 : 1,
        width: fullWidth
          ? "100%"
          : undefined,
        backgroundColor: "#FFFFFF",
        borderRadius: 22,
        paddingVertical: 22,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1,
        borderColor: "#E5E7EB",
        shadowColor: "#000",
        shadowOpacity: 0.05,
        shadowRadius: 8,
        shadowOffset: {
          width: 0,
          height: 3,
        },
        elevation: 2,
      }}
    >
      <Ionicons
        name={icon}
        size={30}
        color="#2563EB"
      />

      <Text
        style={{
          marginTop: 8,
          color: "#111827",
          fontWeight: "800",
          fontSize: 15,
        }}
      >
        {title}
      </Text>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.headerSide}
          onPress={() =>
            navigation.goBack()
          }
        >
          <Ionicons
            name="chevron-back"
            size={28}
            color="#2563EB"
          />
        </TouchableOpacity>

        <View style={styles.headerCenter}>
          <Text
            numberOfLines={1}
            style={styles.title}
          >
            {title}
          </Text>

          <Text style={styles.date}>
            {date}
          </Text>
        </View>

        {isCurrentMemberActive ? (
          <TouchableOpacity
            style={styles.headerSide}
            onPress={leaveGroup}
          >
            <Ionicons
              name="exit-outline"
              size={24}
              color="#DC2626"
            />
          </TouchableOpacity>
        ) : (
          <View style={styles.headerSide} />
        )}
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingBottom: 40,
        }}
      >
        <ImageBackground
          source={
            image
              ? { uri: image }
              : require("../../assets/images/trip1.png")
          }
          style={styles.heroImage}
          imageStyle={
            styles.heroImageRadius
          }
        >
          <View
            style={styles.avatarContainer}
          >
            {visibleAvatars.map(
              (member, index) =>
                renderAvatar(
                  member,
                  index
                )
            )}

            {totalMembers > 3 && (
              <View style={styles.moreAvatar}>
                <Text style={styles.moreText}>
                  +{totalMembers - 3}
                </Text>
              </View>
            )}
          </View>
        </ImageBackground>

        <TouchableOpacity
          style={{
            marginHorizontal: 20,
            marginTop: 15,
            backgroundColor: "#2563EB",
            paddingVertical: 16,
            borderRadius: 18,
            flexDirection: "row",
            justifyContent: "center",
            alignItems: "center",
            shadowColor: "#2563EB",
            shadowOpacity: 0.2,
            shadowRadius: 10,
            shadowOffset: {
              width: 0,
              height: 4,
            },
            elevation: 5,
          }}
          onPress={() =>
            navigation.navigate(
              "ViewMembers",
              {
                tripId,
              }
            )
          }
        >
          <Ionicons
            name="people"
            size={20}
            color="#fff"
          />

          <Text
            style={{
              color: "#fff",
              fontWeight: "700",
              marginLeft: 8,
              fontSize: 15,
            }}
          >
            View All Members
          </Text>
        </TouchableOpacity>

        {user?.uid === creatorId &&
          !financeLocked &&
          !paymentWindowOpen && (
            <TouchableOpacity
              onPress={() =>
                navigation.navigate(
                  "CreateTrip",
                  {
                    tripId,
                  }
                )
              }
              style={{
                marginHorizontal: 20,
                marginTop: 12,
                backgroundColor: "#d3d9e8",
                paddingVertical: 14,
                borderRadius: 16,
                flexDirection: "row",
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              <Ionicons
                name="create-outline"
                size={20}
                color="#2563EB"
              />

              <Text
                style={{
                  marginLeft: 8,
                  color: "#2563EB",
                  fontWeight: "800",
                  fontSize: 15,
                }}
              >
                Edit Trip Details
              </Text>
            </TouchableOpacity>
          )}

        <View
          style={{
            marginHorizontal: 20,
            marginTop: 22,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              gap: 14,
              marginBottom: 14,
            }}
          >
            <ActionButton
              title="Chat"
              icon="chatbubble-outline"
              onPress={() =>
                navigation.navigate("Chat", {
                  tripId,
                  tripName: title,
                })
              }
            />

            <ActionButton
              title="Media"
              icon="camera-outline"
              onPress={() =>
                navigation.navigate(
                  "Photos",
                  {
                    tripId,
                  }
                )
              }
            />
          </View>

          <View
            style={{
              flexDirection: "row",
              gap: 14,
              marginBottom: 14,
            }}
          >
            <ActionButton
              title="Plan"
              icon="map-outline"
              onPress={() =>
  navigation.navigate("Plan", {
    tripId,
    title,
  })
}
            />

            <ActionButton
              title="Stay"
              icon="bed-outline"
              onPress={() =>
                Alert.alert(
                  "Coming Soon",
                  "Stay details will be added soon."
                )
              }
            />
          </View>

          <ActionButton
            title="Expenses"
            icon="wallet-outline"
            fullWidth
            onPress={() =>
              navigation.navigate(
                "Expenses",
                {
                  tripId,
                  title,
                }
              )
            }
          />
        </View>

        {user?.uid === creatorId && (
          <TouchableOpacity
            onPress={deleteTrip}
            style={{
              marginHorizontal: 20,
              marginTop: 24,
              marginBottom: 30,
              backgroundColor: "#DC2626",
              paddingVertical: 15,
              borderRadius: 14,
              flexDirection: "row",
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <Ionicons
              name="trash"
              size={20}
              color="#fff"
            />

            <Text
              style={{
                color: "#fff",
                fontWeight: "700",
                marginLeft: 8,
                fontSize: 15,
              }}
            >
              Delete Group
            </Text>
          </TouchableOpacity>
        )}
      </ScrollView>

      <BottomNavbar activeTab="Trips" />
    </SafeAreaView>
  );
}