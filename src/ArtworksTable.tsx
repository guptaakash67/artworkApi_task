import React, { useState, useEffect } from 'react';
import { DataTable } from 'primereact/datatable';
import { Column } from 'primereact/column';
import { Button } from 'primereact/button';
import { Dropdown } from 'primereact/dropdown';

interface Artwork {
  id: number;
  title: string;
  place_of_origin: string | null;
  artist_display: string;
  inscriptions: string | null;
  date_start: number | null;
  date_end: number | null;
}

interface LazyParams {
  first: number;
  rows: number;
  page: number;
}

const ArtworksTable = () => {
  const [artworks, setArtworks] = useState<Artwork[]>([]);
  const [totalRecords, setTotalRecords] = useState(0);
  const [loading, setLoading] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [selectAll, setSelectAll] = useState(false);
  const [lazyParams, setLazyParams] = useState<LazyParams>({
    first: 0,
    rows: 12, // Match API default limit
    page: 1,
  });

  // Compute selected artworks for current page
  const selectedArtworks = artworks.filter((art) => selectedIds.has(art.id));

  useEffect(() => {
    loadArtworks();
  }, [lazyParams]);

  const loadArtworks = async () => {
    setLoading(true);
    try {
      const response = await fetch(
        `https://api.artic.edu/api/v1/artworks?page=${lazyParams.page}&limit=${lazyParams.rows}`
      );
      const data = await response.json();
      setArtworks(data.data);
      setTotalRecords(data.pagination.total);
      // Update selectAll based on current page selections
      setSelectAll(
        artworks.every((art) => selectedIds.has(art.id)) && artworks.length > 0
      );
    } catch (error) {
      console.error('Error fetching artworks:', error);
    } finally {
      setLoading(false);
    }
  };

  const onPage = (event: { first: number; rows: number; page: number }) => {
    setLazyParams({
      ...lazyParams,
      first: event.first,
      rows: event.rows,
      page: event.page + 1, // API pages start at 1
    });
  };

  const onSelectionChange = (e: { value: Artwork[] }) => {
    const newSelectedIds = new Set(selectedIds);
    const diff = e.value.filter((art) => !selectedArtworks.some((s) => s.id === art.id));
    const removed = selectedArtworks.filter((art) => !e.value.some((s) => s.id === art.id));

    diff.forEach((art) => newSelectedIds.add(art.id));
    removed.forEach((art) => newSelectedIds.delete(art.id));

    setSelectedIds(newSelectedIds);
    setSelectAll(e.value.length === artworks.length);
  };

  const onSelectAllChange = (e: { checked: boolean }) => {
    const newSelectedIds = new Set(selectedIds);

    if (e.checked) {
      artworks.forEach((art) => newSelectedIds.add(art.id));
    } else {
      artworks.forEach((art) => newSelectedIds.delete(art.id));
    }

    setSelectedIds(newSelectedIds);
    setSelectAll(e.checked);
  };

  const handleSubmit = () => {
    console.log('Selected Artwork IDs:', Array.from(selectedIds));
    // Here you could send to server or perform action
  };

  // Custom header with dropdown (placeholder for actions) and submit
  const header = (
    <div className="flex justify-content-between align-items-center">
      <Dropdown
        value={null}
        options={[{ label: 'Select all on page', value: 'all' }, { label: 'Deselect all on page', value: 'none' }]}
        onChange={(e) => {
          if (e.value === 'all') {
            onSelectAllChange({ checked: true } as any);
          } else if (e.value === 'none') {
            onSelectAllChange({ checked: false } as any);
          }
        }}
        placeholder="Select rows..."
        style={{ width: '200px' }}
      />
      <Button label="Submit" onClick={handleSubmit} />
    </div>
  );

  return (
    <DataTable
      value={artworks}
      lazy
      dataKey="id"
      paginator
      first={lazyParams.first}
      rows={lazyParams.rows}
      totalRecords={totalRecords}
      onPage={onPage}
      loading={loading}
      selectionMode="checkbox"
      selection={selectedArtworks}
      onSelectionChange={onSelectionChange}
      selectAll={selectAll}
      onSelectAllChange={onSelectAllChange}
      selectionPageOnly
      tableStyle={{ minWidth: '50rem' }}
      header={header}
    >
      <Column selectionMode="multiple" headerStyle={{ width: '3rem' }} />
      <Column field="title" header="Title" />
      <Column field="place_of_origin" header="Place of Origin" />
      <Column field="artist_display" header="Artist Display" />
      <Column field="inscriptions" header="Inscriptions" />
      <Column field="date_start" header="Date Start" />
      <Column field="date_end" header="Date End" />
    </DataTable>
  );
};

export default ArtworksTable;