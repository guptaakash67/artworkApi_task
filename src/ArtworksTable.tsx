import { useState, useEffect, useRef, useCallback } from 'react';
import { DataTable } from 'primereact/datatable';
import { Column } from 'primereact/column';
import { Button } from 'primereact/button';
import { OverlayPanel } from 'primereact/overlaypanel';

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
  const selectedIdsRef = useRef<Set<number>>(selectedIds);
  const [selectAll, setSelectAll] = useState(false);
  const [selectCountInput, setSelectCountInput] = useState<number | ''>('');
  const [selecting, setSelecting] = useState(false);
  const [lazyParams, setLazyParams] = useState<LazyParams>({
    first: 0,
    rows: 12, // Match API default limit
    page: 1,
  });

  // Compute selected artworks for current page
  const selectedArtworks = artworks.filter((art) => selectedIds.has(art.id));

  const loadArtworks = useCallback(async (pageArg?: number, rowsArg?: number) => {
    const pageToUse = pageArg ?? lazyParams.page;
    const rowsToUse = rowsArg ?? lazyParams.rows;
    setLoading(true);
    try {
      const response = await fetch(
        `https://api.artic.edu/api/v1/artworks?page=${pageToUse}&limit=${rowsToUse}`
      );
      const data = await response.json();
      setArtworks(data.data);
      setTotalRecords(data.pagination.total);
      // Update selectAll based on current page selections (use fetched page data)
      setSelectAll(
        data.data.every((art: Artwork) => selectedIdsRef.current.has(art.id)) && data.data.length > 0
      );
    } catch (error) {
      console.error('Error fetching artworks:', error);
    } finally {
      setLoading(false);
    }
  }, [lazyParams.page, lazyParams.rows]);

  useEffect(() => {
    loadArtworks(lazyParams.page, lazyParams.rows);
  }, [loadArtworks, lazyParams.page, lazyParams.rows]);

  const onPage = (event: { first?: number; rows?: number; page?: number }) => {
    // extract values safely
    const first = event.first ?? 0;
    const rows = event.rows ?? lazyParams.rows;
    const page = (event.page ?? 0) + 1; // API pages start at 1

    const newLazy = {
      ...lazyParams,
      first,
      rows,
      page,
    };
    // update state; effect will fetch the new page once
    setLazyParams(newLazy);
  };

  const onSelectionChange = (e: { value: Artwork[] }) => {
    const newSelectedIds = new Set(selectedIds);
    const diff = e.value.filter((art) => !selectedArtworks.some((s) => s.id === art.id));
    const removed = selectedArtworks.filter((art) => !e.value.some((s) => s.id === art.id));

    diff.forEach((art) => newSelectedIds.add(art.id));
    removed.forEach((art) => newSelectedIds.delete(art.id));

  setSelectedIds(newSelectedIds);
  selectedIdsRef.current = newSelectedIds;
    setSelectAll(e.value.length === artworks.length);
  };

  const onSelectAllChange = (e: { checked?: boolean }) => {
    const newSelectedIds = new Set(selectedIds);

    const checked = !!e.checked;
    if (checked) {
      artworks.forEach((art) => newSelectedIds.add(art.id));
    } else {
      artworks.forEach((art) => newSelectedIds.delete(art.id));
    }

  setSelectedIds(newSelectedIds);
  selectedIdsRef.current = newSelectedIds;
    setSelectAll(checked);
  };

  // no submit action here; selection actions are handled immediately

  // We'll render the select controls inside an OverlayPanel attached to the selection header
  const overlayRef = useRef<OverlayPanel | null>(null);

  const selectHeader = (
    <div className="selection-header">
      <button
        type="button"
        className="header-popover-button"
        onClick={(e) => overlayRef.current?.toggle(e)}
        aria-label="Open selection menu"
      >
        ▾
      </button>
  <OverlayPanel ref={overlayRef} appendTo={document.body} showCloseIcon className="custom-popover">
        <div className="popover-content">
          <input
            type="number"
            min={0}
            placeholder="Select rows.."
            value={selectCountInput}
            onChange={(e) => setSelectCountInput(e.target.value === '' ? '' : Number(e.target.value))}
            className="select-count-input"
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                handleSelectCount();
                overlayRef.current?.hide();
              }
            }}
          />
          <Button
            label={selecting ? 'Selecting...' : 'Submit'}
            onClick={() => {
              handleSelectCount();
              overlayRef.current?.hide();
            }}
            disabled={selecting}
          />
        </div>
      </OverlayPanel>
    </div>
  );

  // Select a total of `selectCount` rows across pages (current page first)
  async function handleSelectCount() {
    if (selectCountInput === '' || Number.isNaN(Number(selectCountInput))) return;
    let target = Number(selectCountInput);
    if (target <= 0) {
      // clear selection
      setSelectedIds(new Set());
      setSelectAll(false);
      return;
    }

    // cap to available records
    if (totalRecords && target > totalRecords) target = totalRecords;

    setSelecting(true);
    try {
      let newSelected = new Set(selectedIds);

      // If already more than target, trim arbitrary extras to match target
      if (newSelected.size > target) {
        const arr = Array.from(newSelected).slice(0, target);
        newSelected = new Set(arr);
  setSelectedIds(newSelected);
  selectedIdsRef.current = newSelected;
        // update selectAll for current page
        setSelectAll(artworks.every((art) => newSelected.has(art.id)) && artworks.length > 0);
        return;
      }

      // Fill from current page first
      for (const art of artworks) {
        if (newSelected.size >= target) break;
        if (!newSelected.has(art.id)) newSelected.add(art.id);
      }

      // Fetch subsequent pages until we reach target
      let page = lazyParams.page + 1;
      const rowsPerPage = lazyParams.rows;
      while (newSelected.size < target) {
        // Stop if we've covered all records
        const maxPage = Math.ceil((totalRecords || 0) / rowsPerPage);
        if (page > maxPage) break;

        const resp = await fetch(`https://api.artic.edu/api/v1/artworks?page=${page}&limit=${rowsPerPage}`);
        const data = await resp.json();
        if (!data || !data.data || data.data.length === 0) break;

        for (const art of data.data as Artwork[]) {
          if (newSelected.size >= target) break;
          if (!newSelected.has(art.id)) newSelected.add(art.id);
        }

        page++;
      }

  setSelectedIds(newSelected);
  selectedIdsRef.current = newSelected;
      // update selectAll for current page
      setSelectAll(artworks.every((art) => newSelected.has(art.id)) && artworks.length > 0);
    } catch (err) {
      console.error('Error selecting rows across pages', err);
    } finally {
      setSelecting(false);
    }
  }

  // Toggle selection when a row is clicked
  type RowClickEvent = { data: Record<string, unknown>; originalEvent?: React.MouseEvent<HTMLElement> };
  const onRowClick = (event: RowClickEvent) => {
    // If the click originated from the checkbox itself, ignore here
    const original = event.originalEvent as Event | undefined;
    const target = original && (original.target as HTMLElement | null);
    if (target) {
      if (target.closest("input[type='checkbox']") || target.closest('.p-checkbox')) {
        return; // let the checkbox handler toggle selection
      }
    }

    const art: Artwork = (event.data as unknown) as Artwork;
    const newSelected = new Set(selectedIds);
    if (newSelected.has(art.id)) {
      newSelected.delete(art.id);
    } else {
      newSelected.add(art.id);
    }
    setSelectedIds(newSelected);
    setSelectAll(artworks.every((a) => newSelected.has(a.id)) && artworks.length > 0);
  };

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
  onRowClick={onRowClick}
  rowClassName={(rowData) => (selectedIds.has(rowData.id) ? 'p-highlight selected-row' : '')}
      tableStyle={{ minWidth: '50rem' }}
  // Header removed; controls are attached to the Title column
    >
  <Column selectionMode="multiple" headerStyle={{ width: '3rem' }} />
  {/* small header column for the arrow popover placed between checkbox and Title */}
  <Column headerStyle={{ width: '1.6rem', padding: 0 }} header={selectHeader} />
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