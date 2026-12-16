// DataTable 200 rows × 8 columns (plan 02 §5): mount, then sort (a consumer-side sort: the same keyed rows reversed
// by the first column, which moves every row).
import { DataTable, DataTableBody, DataTableCell, DataTableHead, DataTableRow } from '@rankingcoach/vanguard/DataTable';
import { expectCount, expectThat, forceLayout, frames, label, ProfiledRoot, scenario } from './harness';
const COLUMNS = ['Name', 'Clicks', 'Views', 'Rate', 'Rank', 'Change', 'Owner', 'Updated'];
const ROWS = Array.from({ length: 200 }, (_, i) => ({
    id: i,
    name: label(i),
    clicks: (i * 37) % 1000,
    views: (i * 91) % 10000,
    rate: ((i * 13) % 100) / 10,
    rank: (i % 50) + 1,
    change: ((i * 7) % 21) - 10,
    owner: label(i * 3),
    updated: `2026-12-${String((i % 28) + 1).padStart(2, '0')}`,
}));
const Table = ({ desc }) => {
    const rows = desc ? [...ROWS].reverse() : ROWS;
    return (<DataTable aria-label={'Perf table'}>
      <DataTableHead>
        <DataTableRow>{COLUMNS.map((c) => <DataTableCell key={c}>{c}</DataTableCell>)}</DataTableRow>
      </DataTableHead>
      <DataTableBody>
        {rows.map((row) => (<DataTableRow key={row.id} hover>
            <DataTableCell header>{row.name}</DataTableCell>
            <DataTableCell numeric>{row.clicks}</DataTableCell>
            <DataTableCell numeric>{row.views}</DataTableCell>
            <DataTableCell numeric>{row.rate}</DataTableCell>
            <DataTableCell numeric>{row.rank}</DataTableCell>
            <DataTableCell numeric>{row.change}</DataTableCell>
            <DataTableCell>{row.owner}</DataTableCell>
            <DataTableCell>{row.updated}</DataTableCell>
          </DataTableRow>))}
      </DataTableBody>
    </DataTable>);
};
// One mount plus sort is about 2 ms of render work, close to the 0.1 ms Profiler resolution: on the control a single
// sequence per run spread 16.7 % between sessions. A run therefore does REPS sequences, each on a fresh root, and
// reports the mean of one.
const REPS = 5;
scenario('datatable-200x8', {
    run: async () => {
        const sum = { mountActualMs: 0, mountWallMs: 0, sortActualMs: 0, sortWallMs: 0 };
        for (let rep = 0; rep < REPS; rep++) {
            const r = new ProfiledRoot();
            let t0 = performance.now();
            r.renderSync(<Table desc={false}/>);
            forceLayout();
            sum.mountWallMs += performance.now() - t0;
            await frames(2);
            r.requireWork('the table mount');
            sum.mountActualMs += r.actual;
            expectCount('body rows', r.host.querySelectorAll('tbody tr').length, 200);
            expectCount('cells in the first body row', r.host.querySelector('tbody tr')?.children.length ?? 0, 8);
            expectCount('header cells', r.host.querySelectorAll('thead tr > *').length, 8);
            expectThat(`the first row starts with "${label(0)}"`, (r.host.querySelector('tbody tr')?.textContent ?? '').startsWith(label(0)));
            r.reset();
            t0 = performance.now();
            r.renderSync(<Table desc={true}/>);
            forceLayout();
            sum.sortWallMs += performance.now() - t0;
            await frames(2);
            r.requireWork('the sort');
            sum.sortActualMs += r.actual;
            expectCount('body rows after the sort', r.host.querySelectorAll('tbody tr').length, 200);
            expectThat(`the sort put "${label(199)}" first`, (r.host.querySelector('tbody tr')?.textContent ?? '').startsWith(label(199)));
            r.dispose();
        }
        return Object.fromEntries(Object.entries(sum).map(([k, v]) => [k, v / REPS]));
    },
});
