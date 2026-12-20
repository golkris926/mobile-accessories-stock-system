import CrudPage from '../components/CrudPage';

export default function Brands() {
  return (
    <CrudPage
      title="Brands" singular="Brand" endpoint="/brands"
      fields={[
        { name: 'name', label: 'Brand name', required: true, placeholder: 'e.g. Samsung' },
        { name: 'description', label: 'Description', type: 'textarea' },
      ]}
      columns={[{ key: 'name', label: 'Name' }, { key: 'description', label: 'Description' }]}
    />
  );
}
