export { CustomerDetail } from "./components/customer-detail";
export { CustomersList } from "./components/customers-list";
export { CustomerDetailsContent } from "./components/customer-details-content";
export { EditCustomerDialog } from "./components/edit-customer-dialog";
export { NewCustomerDialog } from "./components/new-customer-dialog";
export { useCustomerDetail } from "./hooks/use-customer-detail";
export { useCustomers } from "./hooks/use-customers";
export { useCreateCustomer } from "./hooks/use-create-customer";
export { useUpdateCustomer } from "./hooks/use-update-customer";
export { useDeleteCustomer } from "./hooks/use-delete-customer";
export { useDebounce } from "./hooks/use-debounce";
export type {
  CreateCustomerPayload,
  CreatedCustomer,
  Customer,
  CustomerDetailResponse,
  CustomerPreferences,
  CustomersFilters,
  CustomersResponse,
  ServiceHistoryEntry,
  UpdateCustomerPayload,
  UpdatedCustomer,
} from "./types";
