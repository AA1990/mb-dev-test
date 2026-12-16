/** @jest-environment node */
import axios from "axios";
import { ALBUMS_URL, fetchAlbumTitles } from "@/server/albums";

jest.mock("axios");
const mockedAxios = axios as jest.Mocked<typeof axios>;

beforeEach(() => jest.resetAllMocks());

describe("fetchAlbumTitles", () => {
  it("AC8: returns the album titles, with a timeout", async () => {
    mockedAxios.get.mockResolvedValue({ data: [{ id: 1, title: "quidem molestiae enim" }, { id: 2 }, null] });

    await expect(fetchAlbumTitles()).resolves.toEqual(["quidem molestiae enim"]);
    expect(mockedAxios.get).toHaveBeenCalledWith(ALBUMS_URL, { timeout: 5000 });
  });

  it("AC11: a network error or timeout becomes a 502", async () => {
    mockedAxios.get.mockRejectedValue(new Error("timeout of 5000ms exceeded"));

    await expect(fetchAlbumTitles()).rejects.toMatchObject({ code: 502 });
  });

  it("AC11: an answer that is not a list becomes a 502", async () => {
    mockedAxios.get.mockResolvedValue({ data: { message: "maintenance" } });

    await expect(fetchAlbumTitles()).rejects.toMatchObject({ code: 502 });
  });
});
