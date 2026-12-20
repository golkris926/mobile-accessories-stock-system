import CrudPage from '../components/CrudPage';

export default function Customers() {
  return (
    <CrudPage
      title="Customers" singular="Customer" endpoint="/customers" writeRoles={['admin', 'staff']} hasHistory
      fields={[
        { name: 'name', label: 'Name', required: true },
        { name: 'phone', label: 'Phone', type: 'tel' },
        { name: 'email', label: 'Email', type: 'email' },
        { name: 'gstin', label: 'GSTIN (optional)', placeholder: '15 characters' },
        { name: 'address', label: 'Address', type: 'textarea' },
        { name: 'notes', label: 'Notes', type: 'textarea' },
      ]}
      columns={[
        { key: 'name', label: 'Name' },
        { key: 'phone', label: 'Phone' },
        { key: 'email', label: 'Email' },
      ]}
    />
  );
}
