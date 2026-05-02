import { useState, useCallback } from "react";
import {
  Page,
  Layout,
  Card,
  TextField,
  Button,
  Stack,
  Text,
  Badge,
  Modal,
} from "@shopify/polaris";
import { ResourcePicker } from "@shopify/app-bridge-react";
import { DeleteMinor } from "@shopify/polaris-icons";

export default function BookingProductSearch() {
  const [open, setOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");
  const [lineItems, setLineItems] = useState([]);
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [modal, setModal] = useState({
    open: false,
    title: "",
    content: "",
    onConfirm: null,
    destructive: false,
    confirmText: "OK",
  });

  const openModal = ({ title, content, onConfirm, destructive = false }) => {
    setModal({
      open: true,
      title,
      content,
      onConfirm,
      destructive,
    });
  };

  const closeModal = () => {
    setModal((prev) => ({ ...prev, open: false }));
  };

  // Search
  const handleSearchChange = (value) => {
    setSearchValue(value);
    if (value.length > 1) setOpen(true);
  };

  // Fetch cost (safe)
  const fetchVariantData = async (variantId) => {
    try {
      const res = await fetch("/api/graphql", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          query: `
              query ($id: ID!) {
                productVariant(id: $id) {
                  inventoryItem {
                    unitCost {
                      amount
                    }
                  }
                  metafields(first: 10) {
                    edges {
                      node {
                        namespace
                        key
                        value
                      }
                    }
                  }
                }
              }
            `,
          variables: { id: variantId },
        }),
      });

      const data = await res.json();

      const variant = data?.data?.productVariant;

      // cost
      const cost = parseFloat(variant?.inventoryItem?.unitCost?.amount || 0);

      // metafields
      const metafields = variant?.metafields?.edges || [];

      const metaObject = {};
      metafields.forEach(({ node }) => {
        metaObject[`${node.namespace}.${node.key}`] = node.value;
      });

      return { cost, metafields: metaObject }; // IMPORTANT
    } catch (err) {
      console.error("API error:", err);
      return { cost: 0, metafields: {} };
    }
  };

  // Handle selection (optimized)
  const handleSelection = useCallback(async (resources) => {
    try {
      setLoading(true);

      const allVariants = [];

      resources.selection.forEach((product) => {
        product.variants.forEach((variant) => {
          allVariants.push({
            variant,
            productTitle: product.title,
          });
        });
      });

      // Parallel calls
      const items = await Promise.all(
        allVariants.map(async ({ variant, productTitle }) => {
          let cost = 0;
          let metafields = {};

          try {
            const data = await fetchVariantData(variant.id);
            cost = data.cost;
            metafields = data.metafields;
          } catch (e) {}

          return {
            id: variant.id,
            productTitle,
            variantTitle: variant.title,
            sku: variant.sku,
            cost,
            sale: parseFloat(variant.price),
            quantity: 1,
            metafields, // now correct
            image: variant.image?.originalSrc || variant.image?.src || null,
          };
        })
      );
      // remove duplicates
      setLineItems((prev) => {
        const filtered = items.filter(
          (newItem) => !prev.some((p) => p.id === newItem.id)
        );
        return [...prev, ...filtered];
      });

      setOpen(false);
      setSearchValue("");
    } catch (err) {
      console.error("Selection error:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  // Quantity update
  const updateQty = (id, qty) => {
    const value = qty === "" ? 1 : Math.max(1, Number(qty));

    setLineItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, quantity: value } : item))
    );
  };

  // Remove item
  const removeItem = (id) => {
    setLineItems((prev) => prev.filter((item) => item.id !== id));
  };

  // Margin
  const getMargin = (cost, sale) => {
    if (!sale || sale === 0) return "0.0";
    return (((sale - cost) / sale) * 100).toFixed(1);
  };

  // Submit
  const handleSubmit = () => {
    if (!invoiceNumber.trim()) {
      openModal({
        title: "Validation Error",
        content: (
          <div
            style={{
              background: "#fdecea",
              border: "1px solid #f1aeb5",
              padding: "10px",
              borderRadius: "8px",
            }}
          >
            <Text fontWeight="medium" style={{ color: "#bf0711" }}>
              Invoice number is required
            </Text>
          </div>
        ),
        destructive: true,
      });
      return;
    }

    if (lineItems.length === 0) {
      openModal({
        title: "Missing Products",
        content: (
          <div
            style={{
              background: "#fdecea",
              border: "1px solid #f1aeb5",
              padding: "10px",
              borderRadius: "8px",
            }}
          >
            <Text fontWeight="medium" style={{ color: "#bf0711" }}>
              Please add at least one product
            </Text>
          </div>
        ),
      });
      return;
    }

    // PDF and CSV
  };

  // Reset
  const handleResetClick = () => {
    openModal({
      title: "Confirm Reset",
      content: (
        <div
          style={{
            background: "#fdecea",
            border: "1px solid #f1aeb5",
            padding: "10px",
            borderRadius: "8px",
          }}
        >
          <Text fontWeight="medium" style={{ color: "#bf0711" }}>
            Are you sure you want to reset the form?
          </Text>
        </div>
      ),

      destructive: true,
      onConfirm: () => {
        setInvoiceNumber("");
        setSearchValue("");
        setLineItems([]);
        setError("");
        setOpen(false);
        closeModal();
      },
    });
  };

  const handleRemoveClick = (item) => {
    openModal({
      title: "Remove Product",
      destructive: true,
      confirmText: "Yes, Remove",
      content: (
        <div style={{ marginTop: "8px" }}>
          <Text variant="headingSm" as="h3">
            Remove this item?
          </Text>

          <div
            style={{
              marginTop: "12px",
              border: "1px solid #e1e3e5",
              borderRadius: "8px",
              overflow: "hidden",
            }}
          >
            {/* Row */}
            <div
              style={{
                display: "flex",
                padding: "10px",
                background: "#f6f6f7",
              }}
            >
              <div style={{ flex: 1, fontWeight: 600 }}>PRODUCT</div>
              <div style={{ flex: 2 }}>{item.productTitle}</div>
            </div>

            {/* Row */}
            <div
              style={{
                display: "flex",
                padding: "10px",
                borderTop: "1px solid #eee",
              }}
            >
              <div style={{ flex: 1, fontWeight: 600 }}>SIZE</div>
              <div style={{ flex: 2, color: "#6d7175" }}>
                {item.variantTitle || "-"}
              </div>
            </div>

            {/* Row */}
            <div
              style={{
                display: "flex",
                padding: "10px",
                borderTop: "1px solid #eee",
              }}
            >
              <div style={{ flex: 1, fontWeight: 600 }}>TICKET COLOUR</div>
              <div style={{ flex: 2, color: "#6d7175" }}>
                {item.metafields?.["custom.ticket_colour"] || "-"}
              </div>
            </div>
          </div>
        </div>
      ),
      onConfirm: () => {
        removeItem(item.id);
        closeModal();
      },
    });
  };

  const totalUnits = lineItems.reduce(
    (sum, item) => sum + Number(item.quantity || 0),
    0
  );

  const totalPrice = lineItems.reduce(
    (sum, item) => sum + (item.quantity * item.cost || 0),
    0
  );

  const totalCost = lineItems.reduce(
    (sum, item) => sum + (item.quantity * item.cost || 0),
    0
  );

  const totalProfit = totalPrice - totalCost;

  return (
    <Page
      title="Stock Received"
      subtitle="Receive inventory and sync to Shopify"
      primaryAction={{
        content: "Finish & Add to Inventory",
        onAction: handleSubmit,
        loading: loading,
      }}
    >
      <Layout>
        {/* 🔹 Invoice */}
        <Layout.Section>
          <Card title="Invoice Specification" sectioned>
            <Stack distribution="fillEvenly">
              <TextField
                label="Supplier Invoice Reference (Optional)"
                value={invoiceNumber}
                onChange={(val) => {
                  setInvoiceNumber(val);
                  if (val) setError("");
                }}
                placeholder="e.g. INV-2026-00421"
                requiredIndicator
                error={error}
              />
              <TextField
                label="Date Booked In"
                value={new Date().toLocaleString()}
                disabled
              />
            </Stack>
          </Card>
        </Layout.Section>

        {/* 🔹 Product Selection */}
        <Layout.Section>
          <Card title="Product Selection" sectioned>
            <div style={{ display: "flex", gap: "12px" }}>
              <div style={{ flex: 1 }}>
                <TextField
                  value={searchValue}
                  onChange={handleSearchChange}
                  placeholder="Search by SKU or PLU..."
                  autoComplete="off"
                  clearButton
                  onClearButtonClick={() => {
                    setSearchValue("");
                    setOpen(false);
                  }}
                />
              </div>

              <Button loading={loading} onClick={() => setOpen(true)}>
                Browse
              </Button>
            </div>
          </Card>
        </Layout.Section>

        {/* 🔹 Draft Cart */}
        {lineItems.length > 0 && (
          <Layout.Section>
            <Card title={`Draft Cart (${lineItems.length} lines)`}>
              <div style={{ padding: 16 }}>
                {/* Header */}
                <div
                  style={{
                    display: "flex",
                    fontWeight: 600,
                    paddingBottom: "10px",
                    borderBottom: "1px solid #e1e3e5",
                    color: "#6d7175",
                  }}
                >
                  <div style={{ flex: 3 }}>PRODUCT</div>
                  <div style={{ flex: 1, textAlign: "center" }}>QTY</div>
                  <div style={{ flex: 1 }}>COST</div>
                  <div style={{ flex: 1 }}>SALE</div>
                  <div style={{ flex: 1 }}>MARGIN</div>
                  <div style={{ flex: 1 }}>ACTION</div>
                </div>

                {/* Rows */}
                {lineItems.map((item) => (
                  <div
                    key={item.id}
                    className="cart-row"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      padding: "14px 5px",
                      borderBottom: "1px solid #f1f2f3",
                    }}
                  >
                    {/* Product */}
                    <div
                      style={{
                        flex: 3,
                        display: "flex",
                        gap: "12px",
                        alignItems: "center",
                      }}
                    >
                      {/* Image LEFT */}
                      <div>
                        {item.image ? (
                          <img
                            src={item.image}
                            alt={item.productTitle}
                            style={{
                              width: "50px",
                              height: "50px",
                              objectFit: "cover",
                              borderRadius: "6px",
                              border: "1px solid #e1e3e5",
                            }}
                          />
                        ) : (
                          <div
                            style={{
                              width: "50px",
                              height: "50px",
                              background: "#f4f6f8",
                              borderRadius: "6px",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              fontSize: "10px",
                              color: "#6d7175",
                            }}
                          >
                            No Img
                          </div>
                        )}
                      </div>

                      {/* RIGHT SIDE CONTENT */}
                      <div style={{ display: "flex", flexDirection: "column" }}>
                        {/* Title */}
                        <Text variant="bodyMd" fontWeight="semibold">
                          {item.productTitle}
                        </Text>

                        {/* Below Title */}
                        <div
                          style={{
                            marginTop: 4,
                            display: "flex",
                            gap: "6px",
                            alignItems: "center",
                            flexWrap: "wrap",
                          }}
                        >
                          <Badge tone="info">
                            SIZE: {item.variantTitle || "Default"}
                          </Badge>

                          <Badge tone="success">
                            Ticket:{" "}
                            {item.metafields?.["custom.ticket_colour"] || "-"}
                          </Badge>
                        </div>
                      </div>
                    </div>

                    {/* Quantity */}
                    <div
                      style={{
                        flex: 1,
                        display: "flex",
                        justifyContent: "center",
                      }}
                    >
                      <div style={{ width: "80px" }}>
                        <TextField
                          type="number"
                          value={String(item.quantity)}
                          onChange={(val) => updateQty(item.id, val)}
                          autoComplete="off"
                        />
                      </div>
                    </div>

                    {/* Cost */}
                    <div style={{ flex: 1 }}>
                      <Text>${item.cost ?? "0.00"}</Text>
                    </div>

                    {/* Sale */}
                    <div style={{ flex: 1 }}>
                      <Text>${item.sale}</Text>
                    </div>

                    {/* Margin */}
                    <div style={{ flex: 1 }}>
                      <span
                        style={{
                          color: "#008060",
                          fontWeight: 600,
                          background: "#e3f1df",
                          padding: "2px 6px",
                          borderRadius: "4px",
                          fontSize: "12px",
                        }}
                      >
                        {getMargin(item.cost, item.sale)}%
                      </span>
                    </div>

                    {/* Actions */}
                    <div
                      style={{
                        flex: 1,
                        display: "flex",
                        gap: "6px",
                      }}
                    >
                      <Button
                        onClick={() => handleRemoveClick(item)}
                        variant="plain"
                        tone="critical"
                        icon={DeleteMinor}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </Layout.Section>
        )}

        <Layout.Section>
          <Card>
            <div
              style={{
                padding: "16px",
                display: "flex",
                justifyContent: "flex-end",
              }}
            >
              <div
                style={{
                  minWidth: "280px",
                  border: "1px solid #e1e3e5",
                  borderRadius: "8px",
                  overflow: "hidden",
                }}
              >
                {/* Row */}
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    padding: "10px",
                  }}
                >
                  <Text fontWeight="medium">Total Units</Text>
                  <Text>{totalUnits}</Text>
                </div>

                {/* Row */}
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    padding: "10px",
                    background: "#f6f6f7",
                  }}
                >
                  <Text fontWeight="medium">Total Cost</Text>
                  <Text fontWeight="semibold">${totalPrice.toFixed(2)}</Text>
                  <Text>Profit: ${totalProfit.toFixed(2)}</Text>
                </div>
              </div>
            </div>
          </Card>
        </Layout.Section>
      </Layout>

      {/* 🔹 Product Picker */}
      <ResourcePicker
        resourceType="Product"
        open={open}
        onCancel={() => setOpen(false)}
        onSelection={handleSelection}
        showVariants
        allowMultiple
        initialQuery={searchValue}
      />

      <div style={{ marginTop: "16px", display: "flex", gap: "10px" }}>
        <Button primary onClick={handleSubmit} loading={loading}>
          Finish & Add to Inventory
        </Button>

        <Button onClick={handleResetClick} disabled={loading}>
          Reset
        </Button>
      </div>

      <Modal
        open={modal.open}
        onClose={closeModal}
        title={modal.title}
        primaryAction={{
          content: modal.confirmText || "Confirm",
          destructive: modal.destructive,
          onAction: modal.onConfirm || closeModal,
        }}
        secondaryActions={[
          {
            content: "Cancel",
            onAction: closeModal,
          },
        ]}
      >
        <Modal.Section>
          <Text>{modal.content}</Text>
        </Modal.Section>
      </Modal>
    </Page>
  );
}