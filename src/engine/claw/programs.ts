import type { CodeSnippets } from '../../types/content';

export const inputs = {
  'sorting-1': [9, 3, 11, 5, 2, 8],
  'sorting-2': [6, 3, 8, 2, 5, 4],
  'sorting-3': [38, 27, 43, 9, 3, 82],
  'sorting-4': [4, 7, 2, 8, 1, 5],
};
export type SortId = keyof typeof inputs;

// The prefix before | names an instruction. Blank lines and edits to either
// program cannot silently shift the other language's highlights.
const sources = {
  'sorting-1': {
    name: 'bubble_sort',
    cpp: `pass|  for (int i = 0; i < n - 1; ++i) {
flag|    bool swapped = false;
scan|    for (int j = 0; j < n - 1 - i; ++j) {
compare|      if (a[j] > a[j + 1]) {
save|        int tmp = a[j];
left|        a[j] = a[j + 1];
right|        a[j + 1] = tmp;
changed|        swapped = true;
      }
    }
stop|    if (!swapped) break;
  }`,
    py: `pass|for i in range(n - 1):
flag|    swapped = False
scan|    for j in range(n - 1 - i):
compare|        if a[j] > a[j + 1]:
save|            tmp = a[j]
left|            a[j] = a[j + 1]
right|            a[j + 1] = tmp
changed|            swapped = True
stop|    if not swapped: break`,
  },
  'sorting-2': {
    name: 'insertion_sort',
    cpp: `pass|  for (int i = 1; i < n; ++i) {
key|    int key = a[i];
start|    int j = i - 1;
compare|    while (j >= 0 && a[j] > key) {
shift|      a[j + 1] = a[j];
back|      --j;
    }
put|    a[j + 1] = key;
  }`,
    py: `pass|for i in range(1, n):
key|    key = a[i]
start|    j = i - 1
compare|    while j >= 0 and a[j] > key:
shift|        a[j + 1] = a[j]
back|        j -= 1
put|    a[j + 1] = key`,
  },
  'sorting-3': {
    name: 'merge_sort',
    cpp: `void merge(int a[], int L, int mid, int R) {
  int tmp[N];
start|  int i = L, j = mid + 1, k = L;
scan|  while (i <= mid && j <= R) {
compare|    if (a[i] <= a[j])
left|      tmp[k++] = a[i++];
    else
right|      tmp[k++] = a[j++];
  }
restL|  while (i <= mid) tmp[k++] = a[i++];
restR|  while (j <= R) tmp[k++] = a[j++];
copy|  for (k = L; k <= R; ++k)
write|    a[k] = tmp[k];
}

void sortRange(int a[], int L, int R) {
base|  if (L >= R) return;
split|  int mid = L + (R - L) / 2;
recurL|  sortRange(a, L, mid);
recurR|  sortRange(a, mid + 1, R);
join|  merge(a, L, mid, R);
}`,
    py: `def merge(a, L, mid, R):
    tmp = [0] * len(a)
start|    i, j, k = L, mid + 1, L
scan|    while i <= mid and j <= R:
compare|        if a[i] <= a[j]:
left|            tmp[k] = a[i]
incL|            i += 1
        else:
right|            tmp[k] = a[j]
incR|            j += 1
inc|        k += 1
restL|    while i <= mid:
tailL|        tmp[k] = a[i]
nextL|        i, k = i + 1, k + 1
restR|    while j <= R:
tailR|        tmp[k] = a[j]
nextR|        j, k = j + 1, k + 1
copy|    for k in range(L, R + 1):
write|        a[k] = tmp[k]

def sort_range(a, L, R):
base|    if L >= R: return
split|    mid = (L + R) // 2
recurL|    sort_range(a, L, mid)
recurR|    sort_range(a, mid + 1, R)
join|    merge(a, L, mid, R)`,
  },
  'sorting-4': {
    name: 'quick_sort',
    cpp: `void sortRange(int a[], int L, int R) {
base|  if (L >= R) return;
pivot|  int pivot = a[R];
start|  int i = L - 1;
scan|  for (int j = L; j < R; ++j) {
compare|    if (a[j] < pivot) {
grow|      ++i;
swap|      if (i != j) swap(a[i], a[j]);
    }
  }
place|  int p = i + 1;
put|  if (p != R) swap(a[p], a[R]);
recurL|  sortRange(a, L, p - 1);
recurR|  sortRange(a, p + 1, R);
}`,
    py: `def sort_range(a, L, R):
base|    if L >= R: return
pivot|    pivot = a[R]
start|    i = L - 1
scan|    for j in range(L, R):
compare|        if a[j] < pivot:
grow|            i += 1
swap|            if i != j: a[i], a[j] = a[j], a[i]
place|    p = i + 1
put|    if p != R: a[p], a[R] = a[R], a[p]
recurL|    sort_range(a, L, p - 1)
recurR|    sort_range(a, p + 1, R)`,
  },
};

export function program(id: SortId, input: number[]) {
  const source = sources[id];
  const recursive = id === 'sorting-3' || id === 'sorting-4';
  const values = input.join(', ');
  const cpp = `#include <iostream>
${id === 'sorting-4' ? '#include <utility>\n' : ''}using namespace std;
${id === 'sorting-3' ? 'const int N = ' + input.length + ';\n' : ''}
${recursive ? source.cpp + '\n\n' : ''}int main() {
init|  int a[] = {${values}};
size|  int n = ${input.length};
${recursive ? '  sortRange(a, 0, n - 1);' : source.cpp}
  for (int k = 0; k < n; ++k)
print|    cout << a[k] << " ";
done|  return 0;
}`;
  const py = `${recursive ? source.py + '\n\n' : ''}init|a = [${values}]
size|n = len(a)
${recursive ? 'sort_range(a, 0, n - 1)' : source.py}
for k in range(n):
print|    print(a[k], end=" ")
done|print()`;
  return anchoredProgram(source.name, cpp, py);
}

export function anchoredProgram(name: string, cpp: string, py: string) {
  const anchors: Record<keyof CodeSnippets, Map<string, number>> = { cpp: new Map(), py: new Map() };
  function parse(text: string, lang: keyof CodeSnippets) {
    return text.split('\n').map((row, index) => row.replace(/^(\w+)\|/, (_, tag) => {
      if (anchors[lang].has(tag)) throw new Error(`Duplicate ${name} instruction: ${lang}/${tag}`);
      anchors[lang].set(tag, index + 1);
      return '';
    }));
  }
  const code = { cpp: parse(cpp, 'cpp'), py: parse(py, 'py') };
  function line(tag: string, pyTag = tag) {
    const cpp = anchors.cpp.get(tag), py = anchors.py.get(pyTag);
    if (!cpp || !py) throw new Error(`Missing ${name} instruction: ${tag}/${pyTag}`);
    return { cpp, py };
  }
  return { name, code, line };
}
