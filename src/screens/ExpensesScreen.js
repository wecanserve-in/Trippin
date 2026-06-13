import React from "react";

import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Alert,
  TextInput,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import {
  doc,
  onSnapshot,
  updateDoc,
  collection,
  addDoc,
  serverTimestamp,
} from "firebase/firestore";

import { db } from "../services/firebase";
import { useAuth } from "../context/AuthContext";

export default function ExpensesScreen({
  route,
  navigation,
}) {
  const { user } = useAuth();

  const { tripId, title = "Expenses" } =
    route.params || {};

  const [tripData, setTripData] =
    React.useState(null);

  const [amount, setAmount] =
    React.useState("");

  const [description, setDescription] =
    React.useState("");

  const [category, setCategory] =
    React.useState("Food");

  const [customCategory, setCustomCategory] =
    React.useState("");

  const [showCategories, setShowCategories] =
    React.useState(false);

  const [budgetOpen, setBudgetOpen] =
    React.useState(false);

  const categories = [
    "Travel",
    "Food",
    "Stay",
    "Shopping",
    "Tickets",
    "Fuel",
    "Other",
  ];

  React.useEffect(() => {
    const unsub = onSnapshot(
      doc(db, "trips", tripId),
      (snapshot) => {
        if (!snapshot.exists()) return;
        setTripData(snapshot.data());
      }
    );

    return unsub;
  }, [tripId]);

  const liveBudget =
    tripData?.budget || 0;

  const liveMembers =
    tripData?.members || [];

  const payments =
    tripData?.payments || {};

  const expenses =
    tripData?.expenses || [];

  const isAdmin =
    tripData?.userId === user?.uid;

  const financeLocked =
    tripData?.financeLocked || false;

  const paymentWindowOpen =
    tripData?.paymentWindowOpen || false;

  const activeMembers =
    liveMembers.filter((member) => {
      if (typeof member === "string") {
        return true;
      }

      return (
        member.status !== "left" &&
        member.status !== "removed"
      );
    });

  const totalMembers =
    activeMembers.length || 1;

  const perPerson =
    Math.ceil(liveBudget / totalMembers);

  const liveCollected =
    Object.values(payments).reduce(
      (sum, payment) =>
        sum + (payment.amount || 0),
      0
    );

  const totalSpent =
    expenses.reduce(
      (sum, expense) =>
        sum + Number(expense.amount || 0),
      0
    );

  const remainingBudget =
    liveBudget - totalSpent;

  const userPayment =
    payments[user?.uid] || null;

  const amountAlreadyPaid =
    userPayment?.amount || 0;

  const remainingAmount =
    perPerson - amountAlreadyPaid;

  const hasCredit =
    remainingAmount < 0;

  const canPay =
    financeLocked &&
    paymentWindowOpen &&
    remainingAmount > 0;

  const progress =
    liveBudget > 0
      ? Math.min(
          Math.round(
            (liveCollected / liveBudget) *
              100
          ),
          100
        )
      : 0;

  const spentProgress =
    liveBudget > 0
      ? Math.min(
          Math.round(
            (totalSpent / liveBudget) *
              100
          ),
          100
        )
      : 0;

  const handlePayment = () => {
    if (!canPay) {
      Alert.alert(
        "Payments Closed",
        "Payments open 2 days before trip."
      );
      return;
    }

    Alert.alert(
      "Test Payment",
      `Pay ₹${remainingAmount}?`,
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Pay",
          onPress: async () => {
            try {
              const newTotalPaid =
                amountAlreadyPaid +
                remainingAmount;

              await updateDoc(
                doc(db, "trips", tripId),
                {
                  collected:
                    liveCollected +
                    remainingAmount,

                  [`payments.${user.uid}`]: {
                    amount: newTotalPaid,
                    status: "paid",
                    paidAt:
                      new Date().toISOString(),
                    paymentId: "",
                    paymentMethod: "test",
                  },
                }
              );

              Alert.alert(
                "Success",
                "Payment Recorded"
              );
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

  const addExpense = async () => {
    if (!isAdmin) {
      Alert.alert(
        "Not Allowed",
        "Only admin can add expenses."
      );
      return;
    }

    if (!amount.trim()) {
      Alert.alert(
        "Missing Amount",
        "Please enter expense amount."
      );
      return;
    }

    if (
      category === "Other" &&
      !customCategory.trim()
    ) {
      Alert.alert(
        "Missing Category",
        "Please enter expense category."
      );
      return;
    }

    try {
      const finalCategory =
        category === "Other"
          ? customCategory.trim()
          : category;

      const newExpense = {
        id: `${Date.now()}-${user.uid}`,
        amount: Number(amount),
        category: finalCategory,
        description:
          description.trim() || finalCategory,
        addedBy: user.uid,
        addedAt:
          new Date().toISOString(),
        dayLabel:
          new Date().toLocaleDateString(),
      };

      const updatedExpenses = [
        newExpense,
        ...expenses,
      ];

      await updateDoc(
        doc(db, "trips", tripId),
        {
          expenses: updatedExpenses,
          lastExpenseUpdatedAt:
            new Date().toISOString(),
        }
      );

      const memberUids = activeMembers
        .map((member) =>
          typeof member === "string"
            ? member
            : member.uid
        )
        .filter(Boolean);

      await Promise.all(
        memberUids
          .filter((uid) => uid !== user.uid)
          .map((uid) =>
            addDoc(
              collection(
                db,
                "notifications"
              ),
              {
                receiverUid: uid,
                senderUid: user.uid,
                tripId,
                type: "expense_update",
                status: "info",
                read: false,
                title: "New Expense Added",
                message: `₹${amount} spent on ${finalCategory} in ${title}.`,
                createdAt:
                  serverTimestamp(),
              }
            )
          )
      );

      setAmount("");
      setDescription("");
      setCustomCategory("");
      setCategory("Food");
      setShowCategories(false);

      Alert.alert(
        "Success",
        "Expense added successfully."
      );
    } catch (e) {
      Alert.alert("Error", e.message);
    }
  };

  const SummaryBox = ({
    label,
    value,
    color,
    bg,
    icon,
  }) => (
    <View
      style={{
        flex: 1,
        backgroundColor: bg,
        borderRadius: 16,
        padding: 14,
      }}
    >
      <Ionicons
        name={icon}
        size={20}
        color={color}
      />

      <Text
        style={{
          marginTop: 8,
          color,
          fontSize: 12,
          fontWeight: "800",
        }}
      >
        {label}
      </Text>

      <Text
        style={{
          marginTop: 6,
          fontSize: 18,
          fontWeight: "900",
          color: "#111827",
        }}
      >
        {value}
      </Text>
    </View>
  );

  const renderBudgetAction = () => {
    if (!paymentWindowOpen) {
      return (
        <View
          style={{
            backgroundColor: "#F1F5F9",
            paddingHorizontal: 12,
            paddingVertical: 8,
            borderRadius: 16,
          }}
        >
          <Text
            style={{
              color: "#64748B",
              fontSize: 11,
              fontWeight: "900",
            }}
          >
            Opens Soon
          </Text>
        </View>
      );
    }

    if (hasCredit) {
      return (
        <View
          style={{
            backgroundColor: "#ECFDF5",
            paddingHorizontal: 12,
            paddingVertical: 8,
            borderRadius: 16,
          }}
        >
          <Text
            style={{
              color: "#16A34A",
              fontSize: 12,
              fontWeight: "900",
            }}
          >
            Credit ₹
            {Math.abs(remainingAmount)}
          </Text>
        </View>
      );
    }

    if (remainingAmount === 0) {
      return (
        <View
          style={{
            backgroundColor: "#22C55E",
            paddingHorizontal: 12,
            paddingVertical: 8,
            borderRadius: 16,
          }}
        >
          <Text
            style={{
              color: "#fff",
              fontSize: 12,
              fontWeight: "900",
            }}
          >
            Paid
          </Text>
        </View>
      );
    }

    return (
      <TouchableOpacity
        onPress={handlePayment}
        style={{
          backgroundColor: "#2563EB",
          paddingHorizontal: 14,
          paddingVertical: 9,
          borderRadius: 16,
        }}
      >
        <Text
          style={{
            color: "#fff",
            fontSize: 12,
            fontWeight: "900",
          }}
        >
          Pay ₹{remainingAmount}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView
      style={{
        flex: 1,
        backgroundColor: "#F8FAFC",
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          paddingHorizontal: 20,
          paddingVertical: 16,
          backgroundColor: "#fff",
          borderBottomWidth: 1,
          borderBottomColor: "#E5E7EB",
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
            color="#111827"
          />
        </TouchableOpacity>

        <View style={{ marginLeft: 12 }}>
          <Text
            style={{
              fontSize: 22,
              fontWeight: "900",
              color: "#111827",
            }}
          >
            Expenses
          </Text>

          <Text
            style={{
              color: "#64748B",
              fontWeight: "600",
            }}
          >
            {title}
          </Text>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          padding: 20,
          paddingBottom: 40,
        }}
      >
        <View
          style={{
            backgroundColor: "#fff",
            borderRadius: 22,
            padding: 16,
            borderWidth: 1,
            borderColor: "#E5E7EB",
            marginBottom: 18,
          }}
        >
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() =>
              setBudgetOpen(!budgetOpen)
            }
            style={{
              flexDirection: "row",
              alignItems: "center",
            }}
          >
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  color: "#64748B",
                  fontSize: 12,
                  fontWeight: "800",
                }}
              >
                Trip Budget
              </Text>

              <Text
                style={{
                  marginTop: 2,
                  fontSize: 24,
                  fontWeight: "900",
                  color: "#111827",
                }}
              >
                ₹
                {liveBudget.toLocaleString()}
              </Text>

              <Text
                style={{
                  marginTop: 2,
                  color: "#94A3B8",
                  fontSize: 11,
                  fontWeight: "700",
                }}
              >
                {progress}% funded •{" "}
                {totalMembers} members
              </Text>
            </View>

            <View
              style={{
                alignItems: "flex-end",
                marginRight: 10,
              }}
            >
              {renderBudgetAction()}
            </View>

            <View
              style={{
                width: 34,
                height: 34,
                borderRadius: 17,
                backgroundColor: "#F1F5F9",
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              <Ionicons
                name={
                  budgetOpen
                    ? "chevron-up"
                    : "chevron-down"
                }
                size={20}
                color="#475569"
              />
            </View>
          </TouchableOpacity>

          {budgetOpen && (
            <View
              style={{
                marginTop: 18,
              }}
            >
              <View
                style={{
                  flexDirection: "row",
                  gap: 10,
                  marginBottom: 18,
                }}
              >
                <SummaryBox
                  label="Collected"
                  value={`₹${liveCollected}`}
                  color="#16A34A"
                  bg="#ECFDF5"
                  icon="checkmark-circle-outline"
                />

                <SummaryBox
                  label="Your Share"
                  value={`₹${perPerson}`}
                  color="#2563EB"
                  bg="#EFF6FF"
                  icon="person-outline"
                />
              </View>

              <View
                style={{
                  marginBottom: 18,
                }}
              >
                <View
                  style={{
                    height: 10,
                    backgroundColor: "#E5E7EB",
                    borderRadius: 10,
                    overflow: "hidden",
                  }}
                >
                  <View
                    style={{
                      width: `${progress}%`,
                      height: "100%",
                      backgroundColor:
                        "#2563EB",
                    }}
                  />
                </View>

                <Text
                  style={{
                    textAlign: "right",
                    marginTop: 6,
                    color: "#64748B",
                    fontSize: 12,
                    fontWeight: "700",
                  }}
                >
                  {progress}% funded
                </Text>
              </View>

              {!paymentWindowOpen ? (
                <View
                  style={{
                    backgroundColor: "#F8FAFC",
                    borderRadius: 16,
                    padding: 14,
                    alignItems: "center",
                  }}
                >
                  <Ionicons
                    name="lock-closed"
                    size={20}
                    color="#64748B"
                  />

                  <Text
                    style={{
                      marginTop: 8,
                      color: "#475569",
                      fontWeight: "800",
                      textAlign: "center",
                    }}
                  >
                    Payments open 2 days before trip
                  </Text>
                </View>
              ) : hasCredit ? (
                <View
                  style={{
                    backgroundColor: "#ECFDF5",
                    borderRadius: 16,
                    padding: 14,
                    alignItems: "center",
                  }}
                >
                  <Text
                    style={{
                      color: "#16A34A",
                      fontWeight: "900",
                      fontSize: 16,
                    }}
                  >
                    Credit ₹
                    {Math.abs(
                      remainingAmount
                    )}
                  </Text>
                </View>
              ) : remainingAmount === 0 ? (
                <View
                  style={{
                    backgroundColor: "#22C55E",
                    borderRadius: 16,
                    padding: 14,
                    alignItems: "center",
                  }}
                >
                  <Text
                    style={{
                      color: "#fff",
                      fontWeight: "900",
                      fontSize: 15,
                    }}
                  >
                    ✓ Payment Completed
                  </Text>
                </View>
              ) : (
                <TouchableOpacity
                  onPress={handlePayment}
                  style={{
                    backgroundColor: "#2563EB",
                    paddingVertical: 15,
                    borderRadius: 16,
                    alignItems: "center",
                  }}
                >
                  <Text
                    style={{
                      color: "#fff",
                      fontWeight: "900",
                      fontSize: 15,
                    }}
                  >
                    Pay ₹{remainingAmount}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        </View>

        <View
          style={{
            backgroundColor: "#fff",
            borderRadius: 24,
            padding: 20,
            borderWidth: 1,
            borderColor: "#E5E7EB",
          }}
        >
          <Text
            style={{
              fontSize: 22,
              fontWeight: "900",
              color: "#111827",
            }}
          >
            Expense Tracker
          </Text>

          <Text
            style={{
              marginTop: 4,
              color: "#64748B",
              fontWeight: "600",
            }}
          >
            Track where the trip money is spent.
          </Text>

          <View
            style={{
              flexDirection: "row",
              gap: 10,
              marginTop: 16,
              marginBottom: 18,
            }}
          >
            <SummaryBox
              label="Spent"
              value={`₹${totalSpent}`}
              color="#DC2626"
              bg="#FEF2F2"
              icon="receipt-outline"
            />

            <SummaryBox
              label="Balance"
              value={`₹${remainingBudget}`}
              color={
                remainingBudget >= 0
                  ? "#16A34A"
                  : "#DC2626"
              }
              bg={
                remainingBudget >= 0
                  ? "#ECFDF5"
                  : "#FEF2F2"
              }
              icon="cash-outline"
            />
          </View>

          <View style={{ marginBottom: 20 }}>
            <View
              style={{
                height: 10,
                backgroundColor: "#E5E7EB",
                borderRadius: 10,
                overflow: "hidden",
              }}
            >
              <View
                style={{
                  width: `${spentProgress}%`,
                  height: "100%",
                  backgroundColor:
                    remainingBudget >= 0
                      ? "#F59E0B"
                      : "#DC2626",
                }}
              />
            </View>

            <Text
              style={{
                textAlign: "right",
                marginTop: 6,
                color: "#64748B",
                fontSize: 12,
                fontWeight: "700",
              }}
            >
              {spentProgress}% budget used
            </Text>
          </View>

          {isAdmin ? (
            <View
              style={{
                backgroundColor: "#F8FAFC",
                borderRadius: 18,
                padding: 14,
                marginBottom: 20,
              }}
            >
              <Text
                style={{
                  fontSize: 15,
                  fontWeight: "900",
                  color: "#111827",
                  marginBottom: 12,
                }}
              >
                Add New Expense
              </Text>

              <TextInput
                placeholder="Amount ₹"
                keyboardType="numeric"
                value={amount}
                onChangeText={setAmount}
                placeholderTextColor="#94A3B8"
                style={{
                  backgroundColor: "#fff",
                  borderRadius: 14,
                  borderWidth: 1,
                  borderColor: "#E5E7EB",
                  paddingHorizontal: 14,
                  paddingVertical: 13,
                  fontWeight: "700",
                  color: "#111827",
                  marginBottom: 12,
                }}
              />

              <TouchableOpacity
                onPress={() =>
                  setShowCategories(
                    !showCategories
                  )
                }
                style={{
                  backgroundColor: "#fff",
                  borderRadius: 14,
                  borderWidth: 1,
                  borderColor: "#E5E7EB",
                  paddingHorizontal: 14,
                  paddingVertical: 13,
                  marginBottom: 12,
                  flexDirection: "row",
                  justifyContent:
                    "space-between",
                  alignItems: "center",
                }}
              >
                <Text
                  style={{
                    fontWeight: "800",
                    color: "#111827",
                  }}
                >
                  {category === "Other" &&
                  customCategory
                    ? customCategory
                    : category}
                </Text>

                <Ionicons
                  name={
                    showCategories
                      ? "chevron-up"
                      : "chevron-down"
                  }
                  size={20}
                  color="#64748B"
                />
              </TouchableOpacity>

              {showCategories && (
                <View
                  style={{
                    flexDirection: "row",
                    flexWrap: "wrap",
                    gap: 8,
                    marginBottom: 12,
                  }}
                >
                  {categories.map((item) => (
                    <TouchableOpacity
                      key={item}
                      onPress={() => {
                        setCategory(item);
                        if (item !== "Other") {
                          setCustomCategory("");
                          setShowCategories(false);
                        }
                      }}
                      style={{
                        backgroundColor:
                          category === item
                            ? "#2563EB"
                            : "#fff",
                        borderRadius: 20,
                        paddingHorizontal: 13,
                        paddingVertical: 8,
                        borderWidth: 1,
                        borderColor:
                          category === item
                            ? "#2563EB"
                            : "#E5E7EB",
                      }}
                    >
                      <Text
                        style={{
                          color:
                            category === item
                              ? "#fff"
                              : "#111827",
                          fontWeight: "800",
                          fontSize: 12,
                        }}
                      >
                        {item}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              {category === "Other" && (
                <TextInput
                  placeholder="Type custom category"
                  value={customCategory}
                  onChangeText={
                    setCustomCategory
                  }
                  placeholderTextColor="#94A3B8"
                  style={{
                    backgroundColor: "#fff",
                    borderRadius: 14,
                    borderWidth: 1,
                    borderColor: "#E5E7EB",
                    paddingHorizontal: 14,
                    paddingVertical: 13,
                    fontWeight: "700",
                    color: "#111827",
                    marginBottom: 12,
                  }}
                />
              )}

              <TextInput
                placeholder="What was this expense for?"
                value={description}
                onChangeText={
                  setDescription
                }
                placeholderTextColor="#94A3B8"
                style={{
                  backgroundColor: "#fff",
                  borderRadius: 14,
                  borderWidth: 1,
                  borderColor: "#E5E7EB",
                  paddingHorizontal: 14,
                  paddingVertical: 13,
                  fontWeight: "700",
                  color: "#111827",
                  marginBottom: 14,
                }}
              />

              <TouchableOpacity
                onPress={addExpense}
                style={{
                  backgroundColor: "#2563EB",
                  borderRadius: 15,
                  paddingVertical: 15,
                  alignItems: "center",
                }}
              >
                <Text
                  style={{
                    color: "#fff",
                    fontWeight: "900",
                    fontSize: 15,
                  }}
                >
                  Add Expense
                </Text>
              </TouchableOpacity>

              <Text
                style={{
                  marginTop: 12,
                  color: "#64748B",
                  fontSize: 12,
                  lineHeight: 18,
                  fontWeight: "600",
                }}
              >
                Daily reminder: Admin should update
                expenses every day so members can track
                spending clearly.
              </Text>
            </View>
          ) : (
            <View
              style={{
                backgroundColor: "#F8FAFC",
                borderRadius: 16,
                padding: 14,
                marginBottom: 18,
              }}
            >
              <Text
                style={{
                  color: "#64748B",
                  fontWeight: "700",
                  lineHeight: 20,
                }}
              >
                Only the trip admin can add expenses.
                Members can view all spending here.
              </Text>
            </View>
          )}

          <Text
            style={{
              fontSize: 16,
              fontWeight: "900",
              color: "#111827",
              marginBottom: 12,
            }}
          >
            Expense History
          </Text>

          {expenses.length === 0 ? (
            <View
              style={{
                alignItems: "center",
                paddingVertical: 30,
              }}
            >
              <Ionicons
                name="receipt-outline"
                size={55}
                color="#CBD5E1"
              />

              <Text
                style={{
                  marginTop: 10,
                  color: "#64748B",
                  fontWeight: "800",
                }}
              >
                No expenses added yet
              </Text>
            </View>
          ) : (
            expenses.map((expense) => (
              <View
                key={expense.id}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  backgroundColor: "#F8FAFC",
                  borderRadius: 16,
                  padding: 14,
                  marginBottom: 10,
                }}
              >
                <View
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 21,
                    backgroundColor:
                      "#EFF6FF",
                    justifyContent: "center",
                    alignItems: "center",
                    marginRight: 12,
                  }}
                >
                  <Ionicons
                    name="receipt-outline"
                    size={22}
                    color="#2563EB"
                  />
                </View>

                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      fontSize: 15,
                      fontWeight: "900",
                      color: "#111827",
                    }}
                  >
                    {expense.category}
                  </Text>

                  <Text
                    style={{
                      color: "#64748B",
                      fontWeight: "600",
                      marginTop: 3,
                    }}
                  >
                    {expense.description}
                  </Text>

                  <Text
                    style={{
                      color: "#94A3B8",
                      fontWeight: "700",
                      fontSize: 12,
                      marginTop: 4,
                    }}
                  >
                    {expense.dayLabel}
                  </Text>
                </View>

                <Text
                  style={{
                    fontSize: 16,
                    fontWeight: "900",
                    color: "#DC2626",
                  }}
                >
                  ₹{expense.amount}
                </Text>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}