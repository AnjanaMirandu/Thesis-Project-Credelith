"""Extract faculty mappings only from explicit groups in cached institutional pages.

Matches must be unique by exact normalised programme title, institution and cycle.
Ambiguous or renamed programmes are deliberately not assigned a faculty.
"""
import collections
import json
import pathlib
from html.parser import HTMLParser
from refresh_education_catalogue import CACHE, ROOT, normalise

class Node:
    def __init__(self, tag='', attrs=(), parent=None):
        self.tag, self.attrs, self.parent, self.children = tag, dict(attrs), parent, []
    def text(self):
        return ' '.join(' '.join(child if isinstance(child, str) else child.text() for child in self.children).split())
    def walk(self):
        yield self
        for child in self.children:
            if isinstance(child, Node): yield from child.walk()
    def has_class(self, value): return value in self.attrs.get('class','').split()

class Tree(HTMLParser):
    def __init__(self):
        super().__init__(); self.root = Node(); self.current = self.root
    def handle_starttag(self, tag, attrs):
        node = Node(tag, attrs, self.current); self.current.children.append(node)
        if tag not in {'area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr'}: self.current = node
    def handle_endtag(self, tag):
        node = self.current
        while node.parent and node.tag != tag: node = node.parent
        if node.parent: self.current = node.parent
    def handle_data(self, value): self.current.children.append(value)

def page(name):
    parser = Tree(); parser.feed((CACHE / f'{name}.html').read_text(encoding='utf-8-sig')); return parser.root

def main():
    rows = [row for row in json.loads((CACHE/'programmes.json').read_text(encoding='utf-8'))['_data'] if not row.get('prg_isreg_data')]
    candidates = collections.defaultdict(list)
    def add(institution, faculty, title, source, language='en', cycles=None, programme_source=None):
        matches = [row for row in rows if row.get('prg_reg_inst_kodas') == institution and normalise(row.get('prg_pavad_'+language)) == normalise(title) and (not cycles or row.get('stud_pakopa_en') in cycles)]
        if len(matches) == 1:
            row = matches[0]
            candidates[row['prg_valst_kodas']].append({'institutionCode':institution,'faculty':faculty,'facultySource':source,'programmeSource':programme_source,'checkedAt':'2026-10-29'})
    translations = dict(zip([
      'Chemijos ir geomokslų fakultetas','Ekonomikos ir verslo administravimo fakultetas','Filologijos fakultetas','Filosofijos fakultetas','Fizikos fakultetas','Gyvybės mokslų centras','Istorijos fakultetas','Kauno fakultetas','Komunikacijos fakultetas','Matematikos ir informatikos fakultetas','Medicinos fakultetas','Šiaulių akademija','Tarptautinių santykių ir politikos mokslų institutas','Teisės fakultetas','Verslo mokykla'],[
      'Faculty of Chemistry and Geosciences','Faculty of Economics and Business Administration','Faculty of Philology','Faculty of Philosophy','Faculty of Physics','Life Sciences Center','Faculty of History','Kaunas Faculty','Faculty of Communication','Faculty of Mathematics and Informatics','Faculty of Medicine','Šiauliai Academy','Institute of International Relations and Political Science','Faculty of Law','Business School']))
    for filename, source, cycles in [('vu-undergraduate','https://www.vu.lt/stojantiesiems/bakalauro',{'First cycle studies','Integrated studies'}),('vu-masters','https://www.vu.lt/stojantiesiems/magistranturos',{'Second cycle studies'})]:
        tree = page(filename)
        for heading in tree.walk():
            if heading.tag != 'h5' or '_Group_' not in heading.parent.attrs.get('class',''): continue
            faculty = translations.get(heading.text())
            if not faculty: continue
            for anchor in heading.parent.walk():
                if anchor.tag == 'a': add('211950810',faculty,anchor.text(),source,'lt',cycles,anchor.attrs.get('href'))
    # LSMU tab labels identify faculties; restrict links to the 2026/27 study plans.
    tree = page('lsmu-plans')
    for tabs in tree.walk():
        if not tabs.has_class('tabs-h'): continue
        labels = {n.attrs.get('href','')[1:]:n.text() for n in tabs.walk() if n.tag == 'a' and n.attrs.get('href','').startswith('#tab-')}
        for tab in tabs.walk():
            if not tab.has_class('tab-c'): continue
            faculty = labels.get(tab.attrs.get('id'))
            if not faculty: continue
            for anchor in tab.walk():
                href = anchor.attrs.get('href','')
                if anchor.tag != 'a' or '2026-2027' not in href: continue
                context = normalise(anchor.parent.text())
                cycles = {'First cycle studies'} if 'first cycle' in context else {'Second cycle studies'} if 'second cycle' in context else {'Integrated studies'} if 'integrated' in context else None
                add('302536989',faculty,anchor.text(),'https://lsmu.lt/en/for-students/academic-information/','en',cycles,href)
    # KVK's programme panels have explicit faculty headings.
    for heading in page('kvk-programmes').walk():
        if heading.tag != 'h3' or not heading.text().startswith('Faculty of '): continue
        for anchor in heading.parent.walk():
            if anchor.tag == 'a' and anchor.has_class('program-pill'): add('111968056',heading.text(),anchor.text(),'https://www.kvk.lt/en/','en',{'First cycle studies'},anchor.attrs.get('href'))
    for group in page('kauno-faculties').walk():
        if not group.has_class('sps-group-box'): continue
        heading = next((node for node in group.walk() if node.tag == 'h3'), None)
        if heading:
            for anchor in group.walk():
                if anchor.tag == 'a': add('111965284',heading.text(),anchor.text(),'https://kaunokolegija.lt/english/study-programmes/?view=faculty','en',{'First cycle studies'},anchor.attrs.get('href'))
    faculty_urls = {node.attrs.get('href','').rstrip('/'):node.text() for node in page('viko-faculties').walk() if node.tag == 'a' and node.text().startswith('Faculty of ')}
    for group in page('viko-programmes').walk():
        if not group.has_class('wp-block-column'): continue
        faculties = {faculty_urls[node.attrs['href'].rstrip('/')] for node in group.walk() if node.tag == 'a' and node.attrs.get('href','').rstrip('/') in faculty_urls}
        if len(faculties) != 1: continue
        faculty = next(iter(faculties))
        for anchor in group.walk():
            if anchor.tag == 'a' and anchor.text(): add('111965131',faculty,anchor.text(),'https://en.viko.lt/for-students/degree-programmes-in-lt/','en',{'First cycle studies','Short qualification studies'},anchor.attrs.get('href'))
    accepted = {code:values[0] for code,values in candidates.items() if len({value['faculty'] for value in values}) == 1}
    rejected = len(candidates) - len(accepted)
    output = ROOT / 'frontend/src/data/programme-faculties.json'
    output.write_text(json.dumps({'checkedAt':'2026-10-29','mappingMethod':'Unique exact title, institution and cycle matched to an explicitly grouped institutional list','ambiguousExcluded':rejected,'programmes':accepted},ensure_ascii=False,indent=2),encoding='utf-8')
    print('Verified faculty mappings:',len(accepted),'Ambiguous excluded:',rejected)
    print(json.dumps(collections.Counter(value['institutionCode'] for value in accepted.values())))

if __name__ == '__main__': main()
