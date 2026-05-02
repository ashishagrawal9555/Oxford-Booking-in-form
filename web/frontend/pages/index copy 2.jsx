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
  TextField as PolarisTextField,
  Icon,
} from "@shopify/polaris";
import { TitleBar, ResourcePicker } from "@shopify/app-bridge-react";

export default function BookingProductSearch() {
  const [open, setOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");
  const [lineItems, setLineItems] = useState([]);

  // Handle typing
  const handleSearchChange = (value) => {
    setSearchValue(value);
    if (value.length > 1) setOpen(true);
  };

  // Handle selection
  const handleSelection = useCallback((resources) => {
    const selected = resources.selection;

    let items = [];

    selected.forEach((product) => {
      product.variants.forEach((variant) => {
        items.push({
          id: variant.id,
          productTitle: product.title,
          variantTitle: variant.title,
          sku: variant.sku,
          price: parseFloat(variant.price),
          quantity: 1,
        });
      });
    });

    setLineItems((prev) => [...prev, ...items]);
    setOpen(false);
    setSearchValue("");
  }, []);

  // Quantity change
  const updateQty = (id, qty) => {
    setLineItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, quantity: Number(qty) } : item
      )
    );
  };

  // Remove item
  const removeItem = (id) => {
    setLineItems((prev) => prev.filter((item) => item.id !== id));
  };

  return (
    <Page>
      <TitleBar title="Stock Booking" />

      <Layout>
        <Layout.Section>
          <Card sectioned>
            <Text variant="headingMd">Products</Text>

            <Stack alignment="center" spacing="tight">
              <div style={{ flex: 1 }}>
                <TextField
                  value={searchValue}
                  onChange={handleSearchChange}
                  placeholder="Search products"
                />
              </div>

              <Button onClick={() => setOpen(true)}>Browse</Button>
              
            </Stack>
          </Card>

          {/*  Product List UI */}
          {lineItems.length > 0 && (
            <Card>
              <div style={{ padding: 16 }}>
                <div style={{ display: "flex", fontWeight: 600 }}>
                  <div style={{ flex: 3 }}>Product</div>
                  <div style={{ flex: 1 }}>Quantity</div>
                  <div style={{ flex: 1 }}>Total</div>
                  <div style={{ width: 40 }}></div>
                </div>

                {lineItems.map((item) => (
                  <div
                    key={item.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      padding: "12px 0",
                      borderTop: "1px solid #eee",
                    }}
                  >
                    {/* Product Info */}
                    <div style={{ flex: 3 }}>
                      <Text fontWeight="bold">{item.productTitle} <span style={{ color: "#007ace" }}>
                        £{item.price.toFixed(2)}
                      </span></Text>

                      <div>
                        <Badge>{item.variantTitle}</Badge> <span style={{ color: "#6d7175" }}>{item.sku}</span>
                      </div>

                    </div>

                    {/* Quantity */}
                    <div style={{ flex: 1 }}>
                      <PolarisTextField
                        type="number"
                        value={String(item.quantity)}
                        onChange={(val) => updateQty(item.id, val)}
                        autoComplete="off"
                      />
                    </div>

                    {/* Total */}
                    <div style={{ flex: 1 }}>
                      £{(item.price * item.quantity).toFixed(2)}
                    </div>

                    {/* Remove */}
                    <div style={{ width: 40 }}>
                    <Button
                      onClick={() => removeItem(item.id)}
                      variant="plain"
                    >
                      ✕
                    </Button>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </Layout.Section>
      </Layout>

      {/*  Product Picker */}
      <ResourcePicker
        resourceType="Product"
        open={open}
        onCancel={() => setOpen(false)}
        onSelection={handleSelection}
        showVariants
        allowMultiple
        initialQuery={searchValue}
      />
      
    </Page>
  );
}