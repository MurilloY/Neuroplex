import { describe, expect, it } from 'vitest';
import { extractSource } from '../src/scan/extract.js';

const extract = (source: string) => extractSource(source, 'ruby');

const routesOf = async (source: string) =>
  (await extract(source)).symbols.filter((s) => s.kind === 'route').map((s) => s.name);

const callsOf = async (source: string) =>
  (await extract(source)).calls.map((c) => [c.caller, c.callee, c.object, c.objectType]);

describe('extractRuby symbols', () => {
  it('reports modules, classes, methods and visibility', async () => {
    const { symbols } = await extract(`module Admin
  class User < ApplicationRecord
    def initialize(name); @name = name; end
    def active?; true; end
    def self.build; end
    class << self
      def import; end
    end
    scope :recent, -> { order(:id) }
    private def one; end
    def two; end
    private
    def three; end
    public
    def four; end
    def five; end
    private :five
  end
end
class Shop::Cart; end
Point = Struct.new(:x) do
  def norm; end
end
def helper; end
`);
    expect(symbols.map((s) => [s.name, s.kind, s.exported])).toEqual([
      ['Admin', 'class', true],
      ['Admin.User', 'class', true],
      ['Admin.User.active?', 'method', true],
      ['Admin.User.build', 'method', true],
      ['Admin.User.import', 'method', true],
      ['Admin.User.recent', 'method', true],
      ['Admin.User.one', 'method', false],
      ['Admin.User.two', 'method', true],
      ['Admin.User.three', 'method', false],
      ['Admin.User.four', 'method', true],
      ['Admin.User.five', 'method', false],
      ['Shop.Cart', 'class', true],
      ['Point', 'class', true],
      ['Point.norm', 'method', true],
      ['helper', 'function', true],
    ]);
  });

  it('reads # comments, skips directives and reports constants', async () => {
    const { symbols } = await extract(`# frozen_string_literal: true

# Sends the mail.
# @param to [String]
class Mailer # :nodoc:
  # How many times to retry.
  RETRIES = 3
  NAMES = %w[a b].freeze
  # rubocop:disable Metrics
  def run; end
end
`);
    const doc = (name: string) => symbols.find((s) => s.name === name)?.doc;
    expect(doc('Mailer')).toBe('Sends the mail.');
    expect(doc('Mailer.RETRIES')).toBe('How many times to retry. = 3');
    expect(symbols.find((s) => s.name === 'Mailer.NAMES')?.kind).toBe('variable');
    expect(doc('Mailer.run')).toBeUndefined();
  });

  it('reports requires, superclasses and mixins', async () => {
    const { imports, heritage } = await extract(`require 'faraday'
require_relative 'lib/util'
class A < Base::Thing
  include Comparable, Auth::Helper
  extend Forwardable
end`);
    expect(imports.map((i) => i.specifier)).toEqual(['faraday', './lib/util']);
    expect(heritage).toEqual([
      { symbol: 'A', relation: 'extends', target: 'Base::Thing' },
      { symbol: 'A', relation: 'implements', target: 'Comparable' },
      { symbol: 'A', relation: 'implements', target: 'Auth::Helper' },
      { symbol: 'A', relation: 'implements', target: 'Forwardable' },
    ]);
  });
});

describe('extractRuby calls', () => {
  it('types receivers and tells bare calls from local variables', async () => {
    expect(
      await callsOf(`class StoriesController < ApplicationController
  before_action :authenticate, only: [:show]
  belongs_to :author, class_name: "User"
  def show(id, flag: default_flag)
    @story = Story.find(id)
    @story.touch
    vote = Vote.where(id: id).first
    vote.count!
    title = compute
    title.strip
    author.notify
    refresh
    self.log
    super
    Api::Client.new(1)
    NotifyJob.perform_later(vote)
  end
end`),
    ).toEqual([
      ['StoriesController', 'authenticate', 'self', undefined],
      ['StoriesController', 'before_action', undefined, undefined],
      ['StoriesController', 'belongs_to', undefined, undefined],
      ['StoriesController.show', 'default_flag', undefined, undefined],
      ['StoriesController.show', 'find', 'Story', undefined],
      ['StoriesController.show', 'touch', '@story', 'Story'],
      ['StoriesController.show', 'where', 'Vote', undefined],
      ['StoriesController.show', 'count!', 'vote', 'Vote'],
      ['StoriesController.show', 'compute', undefined, undefined],
      ['StoriesController.show', 'strip', 'title', ''],
      ['StoriesController.show', 'notify', 'author', 'User'],
      ['StoriesController.show', 'author', undefined, undefined],
      ['StoriesController.show', 'refresh', undefined, undefined],
      ['StoriesController.show', 'log', 'self', undefined],
      ['StoriesController.show', 'show', 'super', undefined],
      ['StoriesController.show', 'Api::Client', undefined, undefined],
      ['StoriesController.show', 'perform', 'NotifyJob', undefined],
    ]);
  });
});

describe('extractRuby routes', () => {
  it('reads Rails routes and the actions they call', async () => {
    const source = `Rails.application.routes.draw do
  root to: "home#index"
  get "/login" => "login#index"
  get "/top(/:length)", to: "stories#top"
  get "/old", to: redirect("/new")
  match "/hook", to: "hooks#run", via: [:get, :post]
  constraints(id: /x/) do
    resources :stories, only: [:index, :show] do
      member { post :upvote }
      get :recent, on: :collection
      post "hide", to: "hidden#create"
      resources :comments, only: :create
    end
  end
  resource :profile, only: [:show, :update]
  namespace :admin do
    resources :user_groups, only: [:destroy], path: "groups"
  end
  scope "/api", module: "api" do
    get "status", to: "health#show"
  end
end`;
    expect(await routesOf(source)).toEqual([
      'GET /',
      'GET /login',
      'GET /top',
      'GET /old',
      'GET /hook',
      'POST /hook',
      'GET /stories',
      'GET /stories/:id',
      'POST /stories/:id/upvote',
      'GET /stories/recent',
      'POST /stories/:story_id/hide',
      'POST /stories/:story_id/comments',
      'GET /profile',
      'PATCH /profile',
      'PUT /profile',
      'DELETE /admin/groups/:id',
      'GET /api/status',
    ]);
    const calls = await callsOf(source);
    expect(calls).toContainEqual(['GET /', 'index', 'HomeController', undefined]);
    expect(calls).toContainEqual(['POST /stories/:id/upvote', 'upvote', 'StoriesController', undefined]);
    expect(calls).toContainEqual(['GET /stories/recent', 'recent', 'StoriesController', undefined]);
    expect(calls).toContainEqual(['POST /stories/:story_id/hide', 'create', 'HiddenController', undefined]);
    expect(calls).toContainEqual(['GET /profile', 'show', 'ProfilesController', undefined]);
    expect(calls).toContainEqual(['DELETE /admin/groups/:id', 'destroy', 'Admin::UserGroupsController', undefined]);
    expect(calls).toContainEqual(['GET /api/status', 'show', 'Api::HealthController', undefined]);
    expect(calls.some(([caller]) => caller === 'GET /old')).toBe(false);
  });

  it('reads Sinatra and Grape routes', async () => {
    const source = `get('/hello/:name') { greet(params) }
class App < Sinatra::Base
  namespace '/api' do
    post '/items' do
      Item.create(params)
    end
  end
end
class API < Grape::API
  version 'v1', using: :header
  prefix :api
  resource :users do
    get { User.all }
    route_param :id do
      get(:posts) { }
    end
  end
end`;
    expect(await routesOf(source)).toEqual(['GET /hello/:name', 'POST /api/items', 'GET /api/users', 'GET /api/users/:id/posts']);
    expect(await callsOf(source)).toContainEqual(['GET /hello/:name', 'greet', undefined, undefined]);
  });
});

describe('extractRuby requests', () => {
  it('reads HTTP client libraries and request specs', async () => {
    const { requests } = await extract(`class Client
  def initialize; @conn = Faraday.new(url: BASE); end
  def a(id); Faraday.get("#{BASE}/users/#{id}"); end
  def b; @conn.post('/orders'); end
  def c; HTTParty.delete('https://acme.com/x/' + id); end
  def d; Net::HTTP.get(URI("https://acme.com/stock")); end
  def e; cache.get('/not-a-request'); end
  def test_it; get '/stories'; end
end`);
    expect(requests.map((r) => [r.caller, r.method, r.url])).toEqual([
      ['Client.a', 'GET', '{}/users/{}'],
      ['Client.b', 'POST', '/orders'],
      ['Client.c', 'DELETE', 'https://acme.com/x/{}'],
      ['Client.d', 'GET', 'https://acme.com/stock'],
      ['Client.test_it', 'GET', '/stories'],
    ]);
  });
});
