"use client";
import { useAuth } from "@/context/AuthContext";
import { getUserAddress } from "@/services/auth-service";
import Link from "next/link";
import { Edit2, Truck, AlertTriangle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import { API_BASE_URL } from "../constants/api";
import PickupPointModal from "./PickupPointModal";
import { isValidThaiPhone } from "./PhoneField";
import AddressModal, {
  type ThaiAddress,
  emptyThaiAddress,
  formatThaiAddress,
  hydrateThaiAddress,
} from "./AddressModal";

// Display names for the backend's APPROVED_CARRIERS list (src/utils/goship-shipment.ts).
const COURIERS = "DHL Express, Flash Express, Kerry Express, J&T Express, DHL eCommerce and Thailand Post";

/** GoShip needs a street and a subdistrict to book the courier pickup. */
const isShippableAddress = (a: ThaiAddress) => !!a.addressLine1.trim() && !!a.subdistrictCode;

// ── Component ──────────────────────────────────────────────────────────────────

export default function Postage() {
  const { user } = useAuth();
  const hasFetched = useRef(false);

  const [savedAddress, setSavedAddress] = useState<ThaiAddress>(emptyThaiAddress);
  const [openAddressModal, setOpenAddressModal] = useState(false);

  const [openPickupModal, setOpenPickupModal] = useState(false);
  const [pickupAddress, setPickupAddress] = useState<string>("");

  const [phoneNumber, setPhoneNumber] = useState("");
  const [loading, setLoading] = useState(true);
  const [isSavingAll, setIsSavingAll] = useState(false);

  // ── Fetch ────────────────────────────────────────────────────────────────────

  useEffect(() => {
    if (!user?.id || hasFetched.current) return;
    hasFetched.current = true;

    const fetchData = async () => {
      setLoading(true);
      try {
        const userData = await getUserAddress(Number(user.id));
        setSavedAddress(hydrateThaiAddress(userData));
        setPhoneNumber(userData.phoneNumber || "");
        if (userData.pickupAddress) {
          setPickupAddress(userData.pickupAddress);
        }
      } catch (error) {
        console.error("Failed to load postage settings", error);
        hasFetched.current = false;
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [user?.id]);

  // ── Save ─────────────────────────────────────────────────────────────────────

  // Takes the address explicitly so the modal can save the value it just produced.
  const handleSaveAllSettings = async (address: ThaiAddress = savedAddress) => {
    if (!isShippableAddress(address)) {
      toast.error("Add a street address and choose a subdistrict so couriers can collect from you.");
      return;
    }
    setIsSavingAll(true);
    const saveToastId = toast.loading("Saving changes…");

    try {
      await updateUserSettingsAndPostage(Number(user?.id), {
        addressLine1: address.addressLine1.trim(),
        addressLine2: address.addressLine2.trim(),
        // The user schema stores these codes as strings; Strapi rejects numbers.
        provinceCode: address.provinceCode ? String(address.provinceCode) : null,
        districtCode: address.districtCode ? String(address.districtCode) : null,
        subdistrictCode: address.subdistrictCode ? String(address.subdistrictCode) : null,
        postalCode: address.postalCode,
        city: address.city,
        pickupAddress: pickupAddress || null,
      });
      setSavedAddress(address);
      toast.update(saveToastId, {
        render: "Postage settings saved!",
        type: "success",
        isLoading: false,
        autoClose: 2000,
      });
    } catch (error) {
      console.error("Failed to save postage settings", error);
      toast.update(saveToastId, {
        render: "Update failed. Please try again.",
        type: "error",
        isLoading: false,
        autoClose: 3000,
      });
    } finally {
      setIsSavingAll(false);
    }
  };

  // ── Loading ──────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="min-h-[300px] flex items-center justify-center">
        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-[#cb6f4d]" />
      </div>
    );
  }

  // ── Render ───────────────────────────────────────────────────────────────────

  const displayedAddress = formatThaiAddress(savedAddress);

  return (
    <>
      <div className="max-w-2xl mx-auto space-y-8 bg-white pb-12">
        {/* FROM ADDRESS */}
        <section>
          <h2 className="text-lg font-semibold mb-1">From Address</h2>
          <p className="text-sm text-gray-500 mb-2">
            The courier collects your sold items from this address.
          </p>
          <div className="bg-white p-4 rounded-sm shadow-sm flex justify-between items-start border-l-4 border-l-[#cb6f4d] border border-gray-100">
            <div>
              <p className="font-bold text-gray-800">{user?.username}</p>
              <p className="text-gray-600 text-sm">
                {displayedAddress || "No address on file"}
              </p>
            </div>
            <button
              type="button"
              aria-label="Edit address"
              className="text-gray-400 hover:text-gray-600 transition-colors"
              onClick={() => setOpenAddressModal(true)}
            >
              <Edit2 size={18} />
            </button>
          </div>
          {!isShippableAddress(savedAddress) && (
            <p className="mt-2 flex items-start gap-2 text-sm text-amber-700">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              Add your street address and subdistrict. You can&apos;t ship home-delivery orders until you do.
            </p>
          )}
          {!isValidThaiPhone(phoneNumber) && (
            <p className="mt-2 flex items-start gap-2 text-sm text-amber-700">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              <span>
                The courier needs a valid Thai phone number to contact you.{" "}
                <Link href="/setting?tab=account" className="underline font-medium">
                  Update it in Account Setting
                </Link>
              </span>
            </p>
          )}
        </section>

        {/* DROP-OFF POINT */}
        <section>
          <h2 className="text-lg font-semibold mb-2">Drop Off Point</h2>
          {pickupAddress ? (
            <div className="bg-white p-4 rounded-sm shadow-sm flex justify-between items-start border-l-4 border-l-[#cb6f4d] border border-gray-100">
              <div>
                <p className="font-bold text-gray-800">Selected Pickup Location</p>
                <p className="text-gray-600 text-sm">{pickupAddress}</p>
              </div>
              <button
                type="button"
                aria-label="Change pick-up point"
                className="text-gray-400 hover:text-gray-600 transition-colors"
                onClick={() => setOpenPickupModal(true)}
              >
                <Edit2 size={18} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setOpenPickupModal(true)}
              className="w-full flex gap-3 items-center justify-between p-4 bg-blue-50/60 hover:bg-blue-100/40 border-l-4 border-blue-400 rounded-r-lg group text-left"
            >
              <span className="text-gray-900 text-sm md:text-base font-medium">
                Choose a pick-up point
              </span>
              <span className="text-2xl font-light text-[#cb6f4d] group-hover:scale-110 transition-transform pr-1">
                +
              </span>
            </button>
          )}
        </section>

        {/* SHIPPING AS A SELLER */}
        <section className="border border-gray-200 rounded-lg p-4 flex items-start gap-4">
          <div className="mt-0.5 p-2 bg-gray-50 border border-gray-100 rounded-full">
            <Truck className="w-5 h-5 text-gray-600" />
          </div>
          <div className="space-y-1 text-sm text-gray-600">
            <p className="font-semibold text-gray-900">Shipping as a seller</p>
            <p>
              For home delivery, we book the cheapest available courier for you when you confirm an
              order: {COURIERS}. If one courier can&apos;t take the parcel, we try the next one.
            </p>
            <p>The buyer pays the postage at checkout, and you get a tracking number on the order.</p>
          </div>
        </section>

        {/* SAVE */}
        <div className="pt-4 border-t border-gray-100">
          <button
            type="button"
            onClick={() => handleSaveAllSettings()}
            disabled={isSavingAll}
            className="px-8 bg-[#cb6f4d] hover:bg-[#b05b3b] text-white font-medium py-3 rounded-lg flex items-center gap-2 transition-colors disabled:opacity-50"
          >
            {isSavingAll ? "Saving Changes…" : "Save Settings"}
          </button>
        </div>
      </div>

      {/* ── THAI ADDRESS MODAL (saves straight away) ─────────────────────────── */}
      <AddressModal
        isOpen={openAddressModal}
        onClose={() => setOpenAddressModal(false)}
        initialAddress={savedAddress}
        onSave={(addr) => handleSaveAllSettings(addr)}
        title="Edit Address"
        submitLabel="Save Address"
      />

      {/* ── PICKUP MODAL ──────────────────────────────────────────────────────── */}
      <PickupPointModal
        isOpen={openPickupModal}
        onClose={() => setOpenPickupModal(false)}
        onConfirm={(address) => {
          setPickupAddress(address);
          setOpenPickupModal(false);
        }}
      />
    </>
  );
}

// ── API helper ─────────────────────────────────────────────────────────────────

async function updateUserSettingsAndPostage(
  userId: number,
  payload: {
    addressLine1: string;
    addressLine2: string;
    provinceCode: string | null;
    districtCode: string | null;
    subdistrictCode: string | null;
    postalCode: string;
    city: string;
    pickupAddress: string | null;
  },
) {
  const storedJwt = localStorage.getItem("jwt");
  const res = await fetch(`${API_BASE_URL}/api/users/${userId}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${storedJwt}`,
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    throw new Error("Failed to save postage settings");
  }
}
