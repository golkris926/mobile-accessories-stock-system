import CrudPage from '../components/CrudPage';

export default function Categories() {
  return (
    <CrudPage
      title="Categories" singular="Category" endpoint="/categories"
      fields={[
        { name: 'name', label: 'Category name', required: true, placeholder: 'e.g. Chargers' },
        { name: 'description', label: 'Description', type: 'textarea' },
      ]}
      columns={[{ key: 'name', label: 'Name' }, { key: 'description', label: 'Description' }]}
    />
  );
}
