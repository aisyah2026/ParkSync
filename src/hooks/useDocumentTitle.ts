import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

const titles: [pattern: RegExp, title: string][] = [
  [/^\/$/, 'ParkSync — Universiti Malaya'],
  [/^\/app\/?$/, 'Parking app — ParkSync'],
  [/^\/app\/start/, 'Your role and vehicle — ParkSync'],
  [/^\/app\/map/, 'Campus map — ParkSync'],
  [/\/bays\/?$/, 'Choose a bay — ParkSync'],
  [/\/drive\/?$/, 'Driving directions — ParkSync'],
  [/\/parked\/?$/, 'Parked — ParkSync'],
  [/\/walk\/?$/, 'Walking directions — ParkSync'],
  [/\/arrived\/?$/, 'Arrived — ParkSync'],
  [/^\/app\/parking\/[^/]+\/[^/]+/, 'Parking details — ParkSync'],
  [/^\/app\/parking\//, 'Parking results — ParkSync'],
  [/^\/campus/, 'Interactive Campus — ParkSync'],
  [/^\/showcase/, 'Director Mode — ParkSync'],
]

/** Names the browser tab after the current page. Screen readers announce it too. */
export function useDocumentTitle() {
  const { pathname } = useLocation()
  useEffect(() => {
    document.title = titles.find(([pattern]) => pattern.test(pathname))?.[1] ?? 'Page not found — ParkSync'
  }, [pathname])
}
