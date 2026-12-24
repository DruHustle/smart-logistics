import React from "react";
import { View } from "react-native";
import { Body, Card, Heading, Status, styles } from "./ui";

const workflows = [
  {
    name: "Shipment tracking",
    description: "See where a shipment is and what changed.",
    record: "SL-204 · In transit",
    example: "Left the depot at 08:40.",
  },
  {
    name: "Inventory receiving",
    description: "Check delivered quantities against a purchase order.",
    record: "PO-301 · 12 cartons expected",
    example: "10 cartons received.",
  },
  {
    name: "Exception handling",
    description: "Review a delay and record how it was resolved.",
    record: "SL-198 · Delayed",
    example: "Replacement vehicle assigned. Delivery rescheduled for 16:00.",
  },
];

/** What the app does, shown with sample records before sign-in. */
export function SampleTour() {
  return (
    <View style={styles.section}>
      {workflows.map(workflow => (
        <Card key={workflow.name}>
          <View style={styles.group}>
            <Heading level={2}>{workflow.name}</Heading>
            <Body muted>{workflow.description}</Body>
          </View>
          <View>
            <Status>Sample record</Status>
            <View style={{ marginTop: 10, gap: 2 }}>
              <Heading level={3}>{workflow.record}</Heading>
              <Body>{workflow.example}</Body>
            </View>
          </View>
        </Card>
      ))}
    </View>
  );
}
