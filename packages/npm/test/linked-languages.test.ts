import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { fileId } from '../src/graph/ids.js';
import { readGraph } from '../src/graph/jsonl.js';
import { scanProject } from '../src/scan/scan.js';

/** Cross-file behaviour of Kotlin (with Java), Ruby, C and C++, through a real scan. */
const roots: string[] = [];

async function scan(files: Record<string, string>) {
  const root = await mkdtemp(join(tmpdir(), 'neuroplex-linked-'));
  roots.push(root);
  const projectDir = join(root, 'app');
  const brainDir = join(root, 'app-brain');
  for (const [path, content] of Object.entries(files)) {
    await mkdir(dirname(join(projectDir, path)), { recursive: true });
    await writeFile(join(projectDir, path), content);
  }
  const result = await scanProject({ projectDir, brainDir });
  expect(result.failed).toEqual([]);
  const graph = await readGraph(brainDir);
  const short = (id: string) => id.replace(/^\w+:/, '').replace(/^[^#]*\//, '');
  return {
    graph,
    /** `a.kt#A.run -> B.java#B.go` for every edge of a type between project nodes. */
    edges: (type: 'calls' | 'extends' | 'implements' | 'imports' | 'requests') =>
      [...graph.nodes()]
        .flatMap((n) => graph.outgoing(n.id, [type]))
        .filter((e) => !e.to.startsWith('package:'))
        .map((e) => `${short(e.from)} -> ${short(e.to)}`)
        .sort(),
    symbols: (path: string) =>
      [...graph.nodes()].filter((n) => n.type === 'symbol' && n.path === path).map((n) => n.name).sort(),
  };
}

afterAll(async () => {
  await Promise.all(roots.map((root) => rm(root, { recursive: true, force: true })));
});

describe('Kotlin and Java in one project', () => {
  it('resolves calls and supertypes both ways', async () => {
    const { edges } = await scan({
      'src/main/java/com/acme/Repo.java': 'package com.acme;\npublic interface Repo {\n  void save();\n}\n',
      'src/main/java/com/acme/Main.java': [
        'package com.acme;',
        'import com.acme.app.Service;',
        'public class Main {',
        '  private final Service service;',
        '  void run() { service.start(); }',
        '}',
      ].join('\n'),
      'src/main/kotlin/com/acme/app/Service.kt': [
        'package com.acme.app',
        'import com.acme.Repo',
        'class Service(private val repo: Repo) {',
        '    fun start() {',
        '        repo.save()',
        '        audit()',
        '    }',
        '}',
      ].join('\n'),
      'src/main/kotlin/com/acme/app/SqlRepo.kt': 'package com.acme.app\nimport com.acme.Repo\nclass SqlRepo : Repo {\n    override fun save() {}\n}\n',
      'src/main/kotlin/com/acme/app/Audit.kt': 'package com.acme.app\nfun audit() {}\n',
      'src/main/kotlin/com/other/Audit.kt': 'package com.other\nfun audit() {}\n',
    });
    expect(edges('implements')).toEqual(['SqlRepo.kt#SqlRepo -> Repo.java#Repo']);
    expect(edges('calls')).toEqual(
      expect.arrayContaining([
        'Main.java#Main.run -> Service.kt#Service.start',
        'Service.kt#Service.start -> Audit.kt#audit',
        'Service.kt#Service.start -> SqlRepo.kt#SqlRepo.save',
      ]),
    );
    expect(edges('calls').filter((e) => e.endsWith('Audit.kt#audit'))).toHaveLength(1);
  });
});

describe('a Rails project', () => {
  it('links routes to controller actions and controllers to models', async () => {
    const { edges } = await scan({
      'config/routes.rb': 'Rails.application.routes.draw do\n  namespace :admin do\n    resources :stories, only: [:show]\n  end\nend\n',
      'app/controllers/application_controller.rb': 'class ApplicationController\n  def authenticate; end\nend\n',
      'app/controllers/admin/stories_controller.rb': [
        'class Admin::StoriesController < ApplicationController',
        '  before_action :authenticate',
        '  def show',
        '    story = Story.find(params[:id])',
        '    Story.recent(1)',
        '    story.touch_all',
        '    unknown.touch_all',
        '  end',
        'end',
      ].join('\n'),
      'app/models/story.rb': 'class Story\n  def self.recent(n); end\n  def touch_all; end\nend\n',
      'lib/run.rb': "require_relative 'util'\n",
      'lib/util.rb': 'module Util; end\n',
    });
    expect(edges('calls')).toEqual(
      expect.arrayContaining([
        'routes.rb#GET /admin/stories/:id -> stories_controller.rb#Admin.StoriesController.show',
        'stories_controller.rb#Admin.StoriesController -> application_controller.rb#ApplicationController.authenticate',
        'stories_controller.rb#Admin.StoriesController.show -> story.rb#Story.recent',
        'stories_controller.rb#Admin.StoriesController.show -> story.rb#Story.touch_all',
      ]),
    );
    expect(edges('calls').filter((e) => e.endsWith('touch_all'))).toHaveLength(1);
    expect(edges('extends')).toEqual(['stories_controller.rb#Admin.StoriesController -> application_controller.rb#ApplicationController']);
    expect(edges('imports')).toContain('run.rb -> util.rb');
  });
});

describe('C and C++', () => {
  const FILES = {
    'include/db/store.h': [
      '#pragma once',
      'namespace db {',
      '/// Keeps values.',
      'class Store {',
      ' public:',
      '  /// Reads a value.',
      '  int Get(int key);',
      '  int Size() { return size_; }',
      '  virtual void Flush() = 0;',
      ' private:',
      '  int size_;',
      '};',
      'int Count();',
      '}',
    ].join('\n'),
    'src/store.cc': '#include "db/store.h"\nnamespace db {\nint Store::Get(int key) { return Size(); }\nint Count() { return 1; }\n}\n',
    'src/main.cc': '#include <db/store.h>\n#include <vector>\nint main() {\n  db::Store* s = Open();\n  s->Get(1);\n  return db::Count();\n}\n',
    'src/other.cc': 'static int Count() { return 2; }\nint use() { return Count(); }\n',
  };

  it('keeps one symbol per function: the definition, still a member of the class in the header', async () => {
    const { graph, edges, symbols } = await scan(FILES);
    expect(symbols('include/db/store.h')).toEqual(['Store', 'Store.Flush', 'Store.Size']);
    expect(symbols('src/store.cc')).toEqual(['Count', 'Store.Get']);
    const get = [...graph.nodes()].find((n) => n.name === 'Store.Get')!;
    const store = [...graph.nodes()].find((n) => n.name === 'Store')!;
    expect(graph.hasEdge(store.id, 'contains', get.id)).toBe(true);
    expect(edges('calls')).toEqual([
      'main.cc#main -> store.cc#Count',
      'main.cc#main -> store.cc#Store.Get',
      'other.cc#use -> other.cc#Count',
      'store.cc#Store.Get -> store.h#Store.Size',
    ]);
  });

  it('resolves quoted and angle-bracket includes to project files', async () => {
    const { graph } = await scan(FILES);
    const header = fileId('include/db/store.h');
    expect(graph.hasEdge(fileId('src/store.cc'), 'imports', header)).toBe(true);
    expect(graph.hasEdge(fileId('src/main.cc'), 'imports', header)).toBe(true);
  });

  it('labels .h files C only in projects without C++', async () => {
    const c = await scan({ 'a.h': 'int f(void);\n', 'a.c': '#include "a.h"\nint f(void) { return 1; }\n' });
    expect(c.graph.getNode(fileId('a.h'))?.language).toBe('c');
    expect(c.symbols('a.h')).toEqual([]);
    const mixed = await scan({ 'a.h': 'int f();\n', 'a.cpp': '#include "a.h"\nint f() { return 1; }\n' });
    expect(mixed.graph.getNode(fileId('a.h'))?.language).toBe('cpp');
  });
});
